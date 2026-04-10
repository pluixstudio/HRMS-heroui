"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  format,
  parseISO,
  startOfMonth,
  endOfMonth,
  startOfYear,
  subMonths,
} from "date-fns";
import type { inferRouterOutputs } from "@trpc/server";
import { CSVLink } from "react-csv";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AppRouter } from "@/server/routers/_root";
import { trpc } from "@/lib/trpc/react";
import { useDepartments } from "@/hooks/useDepartments";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader } from "@/components/layout/PageHeader";
import { BarChart2, Download } from "lucide-react";

type RouterOutputs = inferRouterOutputs<AppRouter>;
type DashboardData = RouterOutputs["analytics"]["dashboard"];

type DatePreset = "month" | "m3" | "m6" | "ytd" | "m12" | "custom";

const CHART_COLORS = [
  "#1E40AF",
  "#3B82F6",
  "#0D9488",
  "#D97706",
  "#991B1B",
  "#7C3AED",
  "#059669",
  "#DB2777",
];

const FUNNEL_BLUES = [
  "#DBEAFE",
  "#BFDBFE",
  "#93C5FD",
  "#60A5FA",
  "#2563EB",
];

const RECHARTS_TOOLTIP = {
  contentStyle: {
    backgroundColor: "white",
    border: "1px solid #E5E7EB",
    borderRadius: "8px",
    boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1)",
    fontSize: "12px",
  },
} as const;

const AXIS_TICK = { fontSize: 11, fill: "#9CA3AF" };

function useDateRange(
  preset: DatePreset,
  customFrom: string,
  customTo: string
) {
  return React.useMemo(() => {
    const now = new Date();
    switch (preset) {
      case "month":
        return { from: startOfMonth(now), to: endOfMonth(now) };
      case "m3":
        return { from: startOfMonth(subMonths(now, 2)), to: now };
      case "m6":
        return { from: startOfMonth(subMonths(now, 5)), to: now };
      case "ytd":
        return { from: startOfYear(now), to: now };
      case "m12":
        return { from: startOfMonth(subMonths(now, 11)), to: now };
      case "custom": {
        const from = customFrom
          ? parseISO(customFrom)
          : startOfMonth(now);
        const to = customTo ? parseISO(customTo) : now;
        return from <= to ? { from, to } : { from: to, to: from };
      }
    }
  }, [preset, customFrom, customTo]);
}

function ReportCard({
  title,
  description,
  filters,
  csvData,
  csvFilename,
  children,
  empty,
}: {
  title: string;
  description: string;
  filters?: React.ReactNode;
  csvData: Record<string, string | number | null | undefined>[];
  csvFilename: string;
  children: React.ReactNode;
  empty?: boolean;
}) {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-sm">
      <div className="border-b border-[#E2E8F0] p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <h2 className="text-base font-semibold text-[#111827]">{title}</h2>
            <p className="text-xs text-gray-500">{description}</p>
          </div>
          <CSVLink
            data={csvData}
            filename={csvFilename}
            className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-gray-200 px-3 text-xs text-gray-600 no-underline hover:bg-gray-50"
          >
            <Download size={14} aria-hidden />
            Export CSV
          </CSVLink>
        </div>
        {filters ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">{filters}</div>
        ) : null}
      </div>
      <div className="min-h-[260px] flex-1 p-5">
        {empty ? (
          <div className="flex h-[220px] flex-col items-center justify-center gap-2 text-sm text-gray-400">
            <BarChart2 className="h-8 w-8 text-gray-300" aria-hidden />
            No data for this range.
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

function ContractTable({
  rows,
}: {
  rows: DashboardData["contractExpiry"];
}) {
  return (
    <div className="max-h-[min(60vh,400px)] overflow-auto rounded-lg border border-[#E2E8F0]">
      <table className="w-full text-left text-sm">
        <thead className="sticky top-0 bg-[#F8FAFC] text-xs font-medium text-muted-foreground">
          <tr>
            <th className="px-3 py-2">Employee</th>
            <th className="px-3 py-2">Role</th>
            <th className="px-3 py-2">End date</th>
            <th className="px-3 py-2">Days left</th>
            <th className="px-3 py-2">Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const name = `${r.firstName} ${r.lastName}`;
            const urgency = r.urgency as string;
            const rowClass =
              urgency === "critical"
                ? "bg-red-50/90"
                : urgency === "warning"
                  ? "bg-amber-50/90"
                  : "bg-sky-50/50";
            return (
              <tr key={r.id} className={cn("border-t border-border", rowClass)}>
                <td className="px-3 py-2 font-medium text-[#111827]">{name}</td>
                <td className="px-3 py-2 text-muted-foreground">
                  {r.jobTitle ?? "—"}
                </td>
                <td className="px-3 py-2">
                  {r.contractEndDate
                    ? format(new Date(r.contractEndDate), "MMM d, yyyy")
                    : "—"}
                </td>
                <td className="px-3 py-2 font-medium">{r.daysUntil}</td>
                <td className="px-3 py-2">
                  <div className="flex flex-wrap gap-1">
                    <Link
                      href={`/people/employees/${r.id}`}
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                        "h-7 text-xs"
                      )}
                    >
                      View profile
                    </Link>
                    <Link
                      href={`/documents/generate?employeeId=${r.id}`}
                      className={cn(
                        buttonVariants({ variant: "secondary", size: "sm" }),
                        "h-7 text-xs"
                      )}
                    >
                      Renewal doc
                    </Link>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function AnalyticsDashboardClient() {
  const router = useRouter();
  const [preset, setPreset] = React.useState<DatePreset>("month");
  const [customFrom, setCustomFrom] = React.useState(
    () => format(startOfMonth(new Date()), "yyyy-MM-dd")
  );
  const [customTo, setCustomTo] = React.useState(() =>
    format(new Date(), "yyyy-MM-dd")
  );
  const [departmentId, setDepartmentId] = React.useState<string>("");
  const [leaveTypeIds, setLeaveTypeIds] = React.useState<string[]>([]);
  const [reviewScoreKind, setReviewScoreKind] = React.useState<
    "all" | "probation" | "appraisal"
  >("all");

  const { from: dateFrom, to: dateTo } = useDateRange(
    preset,
    customFrom,
    customTo
  );

  const { data: departments } = useDepartments();
  const { data: leaveTypes = [] } = trpc.leave.listLeaveTypesAdmin.useQuery();
  const leaveTypesForFilter = React.useMemo(() => {
    const byId = new Map<string, (typeof leaveTypes)[number]>();
    for (const t of leaveTypes) {
      if (!byId.has(t.id)) byId.set(t.id, t);
    }
    return [...byId.values()];
  }, [leaveTypes]);

  const { data, isLoading, isError, error } = trpc.analytics.dashboard.useQuery(
    {
      dateFrom,
      dateTo,
      departmentId: departmentId || undefined,
      leaveTypeIds: leaveTypeIds.length ? leaveTypeIds : undefined,
      reviewScoreKind,
      absenceThresholdPct: 5,
    }
  );

  if (isError) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Analytics"
          description="Workforce and HR metrics for the selected period."
        />
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error.message}
        </div>
      </div>
    );
  }

  if (isLoading || !data) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Analytics"
          description="Workforce and HR metrics for the selected period."
        />
        <div className="h-12 animate-pulse rounded-lg bg-[#E2E8F0]" />
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-[320px] animate-pulse rounded-xl bg-[#E2E8F0]"
            />
          ))}
        </div>
      </div>
    );
  }

  const headcountCsv = data.headcountOverTime.map((r) => ({
    month: r.month,
    monthKey: r.monthKey,
    headcount: r.count,
  }));

  const attritionCsv = data.attritionByQuarter.map((r) => ({
    quarter: r.quarter,
    voluntaryCount: r.voluntaryCount,
    involuntaryCount: r.involuntaryCount,
    voluntaryRatePct: r.voluntaryRate,
    involuntaryRatePct: r.involuntaryRate,
  }));

  const leaveCsv = data.leaveUsageStacked.map((row) => {
    const out: Record<string, string | number> = { month: String(row.month) };
    for (const k of data.leaveTypeNames) {
      out[k] = Number(row[k] ?? 0);
    }
    return out;
  });

  const absenceCsv = data.absenceByMonth.map((r) => ({
    month: r.month,
    absenceRatePct: r.rate,
    workingDaysLost: r.daysLost,
    targetPct: data.absenceTarget,
  }));

  const tthCsv = [
    ...data.timeToHire.map((r) => ({
      role: r.role,
      avgDaysToHire: r.avgDays,
    })),
    {
      role: "_overall_average",
      avgDaysToHire: data.timeToHireAverage,
    },
  ];

  const scoreHistMerged = data.scoreHistogram.map((h, i) => ({
    ...h,
    bell: data.scoreBellOverlay[i]?.bell ?? 0,
  }));

  const funnelCsv = data.recruitmentFunnel.map((r) => ({
    stage: r.stage,
    count: r.count,
    dropOffFromPriorStagePct: r.dropOffPct,
  }));

  const headcountDeptTotal = data.headcountByDepartment.reduce(
    (a, r) => a + r.value,
    0
  );
  const deptPieCsv = data.headcountByDepartment.map((r) => ({
    department: r.name,
    headcount: r.value,
    pct:
      headcountDeptTotal > 0
        ? Math.round((r.value / headcountDeptTotal) * 1000) / 10
        : 0,
  }));

  const contractCsv = data.contractExpiry.map((r) => ({
    employee: `${r.firstName} ${r.lastName}`,
    department: r.department.name,
    role: r.jobTitle ?? "",
    contractEnd: r.contractEndDate
      ? format(new Date(r.contractEndDate), "yyyy-MM-dd")
      : "",
    daysUntil: r.daysUntil,
    urgency: r.urgency,
  }));

  const onboardCsv = data.onboardingCohorts.map((r) => ({
    cohort: r.cohort,
    hires: r.hires,
    completionPct: r.completionPct,
  }));

  const histCsv = data.scoreHistogram.map((r) => ({
    scoreRange: r.range,
    count: r.count,
  }));

  const probCsv = data.probationDonut.map((r) => ({
    recommendation: r.name,
    count: r.value,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Workforce and HR metrics for the selected period."
      />

      <div className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end lg:justify-between">
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Date range</Label>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["month", "This month"],
                  ["m3", "Last 3 months"],
                  ["m6", "Last 6 months"],
                  ["ytd", "YTD"],
                  ["m12", "Last 12 months"],
                  ["custom", "Custom"],
                ] as const
              ).map(([key, label]) => (
                <Button
                  key={key}
                  type="button"
                  variant="outline"
                  className={cn(
                    "h-8 rounded-lg px-3 text-sm",
                    preset === key
                      ? "border-blue-200 bg-blue-50 font-medium text-blue-700 hover:bg-blue-50"
                      : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                  )}
                  onClick={() => setPreset(key)}
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>
          <p className="w-full text-right text-xs italic text-gray-500 lg:w-auto">
            Showing{" "}
            {format(dateFrom, "MMM d, yyyy")} –{" "}
            {format(dateTo, "MMM d, yyyy")}
          </p>
        </div>

        {preset === "custom" ? (
          <div className="flex flex-wrap items-end gap-3 border-t border-[#E2E8F0] pt-3">
            <div className="space-y-1">
              <Label htmlFor="analytics-from" className="text-xs">
                From
              </Label>
              <input
                id="analytics-from"
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="flex h-9 rounded-md border border-input bg-white px-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="analytics-to" className="text-xs">
                To
              </Label>
              <input
                id="analytics-to"
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="flex h-9 rounded-md border border-input bg-white px-2 text-sm"
              />
            </div>
          </div>
        ) : null}

        <div className="min-w-0 space-y-2 border-t border-[#E2E8F0] pt-3">
          <Label className="text-xs text-muted-foreground">
            Department (all reports)
          </Label>
          <Select
            value={departmentId || "all"}
            onValueChange={(v) => setDepartmentId(v === "all" ? "" : v)}
          >
            <SelectTrigger className="w-48 max-w-xs">
              <SelectValue placeholder="All departments" />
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
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <ReportCard
          title="Headcount over time"
          description="Monthly snapshot of active employee headcount."
          csvData={headcountCsv}
          csvFilename="headcount-over-time.csv"
          empty={data.headcountOverTime.length === 0}
        >
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={data.headcountOverTime}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="month" tick={AXIS_TICK} />
              <YAxis
                tick={AXIS_TICK}
                allowDecimals={false}
                domain={[0, "auto"]}
              />
              <Tooltip contentStyle={RECHARTS_TOOLTIP.contentStyle} />
              <Line
                type="monotone"
                dataKey="count"
                name="Headcount"
                stroke="#3B82F6"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </ReportCard>

        <ReportCard
          title="Attrition rate"
          description="Voluntary vs involuntary turnover as % of quarter-end headcount (terminations from audit trail)."
          csvData={attritionCsv}
          csvFilename="attrition-by-quarter.csv"
          empty={data.attritionByQuarter.length === 0}
        >
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={data.attritionByQuarter}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="quarter" tick={AXIS_TICK} />
              <YAxis tick={AXIS_TICK} />
              <Tooltip
                contentStyle={RECHARTS_TOOLTIP.contentStyle}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0]?.payload as
                    | DashboardData["attritionByQuarter"][number]
                    | undefined;
                  if (!row) return null;
                  return (
                    <div className="rounded-lg border border-[#E5E7EB] bg-white px-2 py-1.5 text-xs shadow-md">
                      <div className="font-medium">{row.quarter}</div>
                      <div>Voluntary: {row.voluntaryRate}% ({row.voluntaryCount})</div>
                      <div>Involuntary: {row.involuntaryRate}% ({row.involuntaryCount})</div>
                    </div>
                  );
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar
                dataKey="voluntaryRate"
                name="Voluntary %"
                fill="#D97706"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="involuntaryRate"
                name="Involuntary %"
                fill="#991B1B"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </ReportCard>

        <ReportCard
          title="Leave usage by type"
          description="Approved leave days stacked by leave type (filtered selection applies to this chart)."
          filters={
            <div className="flex flex-wrap gap-2">
              {leaveTypesForFilter.map((lt) => {
                const on = leaveTypeIds.includes(lt.id);
                const hex = lt.colorHex || "#3B82F6";
                return (
                  <button
                    key={lt.id}
                    type="button"
                    onClick={() =>
                      setLeaveTypeIds((prev) =>
                        prev.includes(lt.id)
                          ? prev.filter((id) => id !== lt.id)
                          : [...prev, lt.id]
                      )
                    }
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs",
                      on
                        ? "border-gray-300 bg-gray-50 font-medium"
                        : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                    )}
                  >
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: hex }}
                      aria-hidden
                    />
                    {lt.name}
                  </button>
                );
              })}
            </div>
          }
          csvData={leaveCsv}
          csvFilename="leave-usage-by-type.csv"
          empty={
            data.leaveUsageStacked.length === 0 || data.leaveTypeNames.length === 0
          }
        >
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={data.leaveUsageStacked}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis
                dataKey="month"
                tick={AXIS_TICK}
                tickFormatter={(v) => {
                  try {
                    return format(parseISO(`${v}-01`), "MMM yy");
                  } catch {
                    return String(v);
                  }
                }}
              />
              <YAxis tick={AXIS_TICK} />
              <Tooltip contentStyle={RECHARTS_TOOLTIP.contentStyle} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {data.leaveTypeNames.map((name, i) => (
                <Bar
                  key={name}
                  dataKey={name}
                  stackId="leave"
                  fill={
                    data.leaveTypeColors[name] ||
                    CHART_COLORS[i % CHART_COLORS.length]
                  }
                  radius={i === data.leaveTypeNames.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </ReportCard>

        <ReportCard
          title="Absence rate"
          description="% of working days lost to approved leave vs capacity (22 wd/employee/mo)."
          csvData={absenceCsv}
          csvFilename="absence-rate.csv"
          empty={data.absenceByMonth.length === 0}
        >
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={data.absenceByMonth}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="month" tick={AXIS_TICK} />
              <YAxis tick={AXIS_TICK} />
              <Tooltip
                contentStyle={RECHARTS_TOOLTIP.contentStyle}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0]?.payload as
                    | DashboardData["absenceByMonth"][number]
                    | undefined;
                  if (!row) return null;
                  return (
                    <div className="rounded-lg border border-[#E5E7EB] bg-white px-2 py-1.5 text-xs shadow-md">
                      <div className="font-medium">{row.month}</div>
                      <div>{row.rate}% absence</div>
                      <div className="text-muted-foreground">
                        ~{row.daysLost} days lost
                      </div>
                    </div>
                  );
                }}
              />
              <ReferenceLine
                y={data.absenceTarget}
                stroke="#EF4444"
                strokeDasharray="4 4"
                label={{
                  value: `${data.absenceTarget}% threshold`,
                  position: "insideTopRight",
                  fontSize: 10,
                }}
              />
              <Line
                type="monotone"
                dataKey="rate"
                name="Absence %"
                stroke="#DC2626"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </ReportCard>

        <ReportCard
          title="Time to hire"
          description="Average days from job posted (created) to hire for applications hired in range."
          csvData={tthCsv}
          csvFilename="time-to-hire.csv"
          empty={data.timeToHire.length === 0}
        >
          <ResponsiveContainer width="100%" height={250}>
            <BarChart
              data={data.timeToHire}
              layout="vertical"
              margin={{ left: 16, right: 16 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis type="number" tick={AXIS_TICK} />
              <YAxis
                type="category"
                dataKey="role"
                width={120}
                tick={AXIS_TICK}
              />
              <Tooltip contentStyle={RECHARTS_TOOLTIP.contentStyle} />
              <ReferenceLine
                x={data.timeToHireAverage}
                stroke="#64748B"
                strokeDasharray="4 4"
                label={{ value: "Avg", position: "top", fontSize: 10 }}
                orientation="vertical"
                ifOverflow="extendDomain"
              />
              <Bar
                dataKey="avgDays"
                name="Avg days"
                fill="#3B82F6"
                radius={[0, 4, 4, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </ReportCard>

        <ReportCard
          title="Recruitment funnel"
          description="Pipeline volume by stage; click a bar to open the board."
          csvData={funnelCsv}
          csvFilename="recruitment-funnel.csv"
          empty={data.recruitmentFunnel.every((r) => r.count === 0)}
        >
          <ResponsiveContainer width="100%" height={280}>
            <BarChart
              data={data.recruitmentFunnel}
              layout="vertical"
              margin={{ left: 8, right: 24 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis type="number" tick={AXIS_TICK} />
              <YAxis
                type="category"
                dataKey="stage"
                width={100}
                tick={AXIS_TICK}
              />
              <Tooltip
                contentStyle={RECHARTS_TOOLTIP.contentStyle}
                content={(props) => {
                  if (!props.active || !props.payload?.length) return null;
                  const row = props.payload[0]
                    ?.payload as DashboardData["recruitmentFunnel"][number];
                  if (!row) return null;
                  return (
                    <div className="rounded-lg border border-[#E5E7EB] bg-white px-2 py-1.5 text-xs shadow-md">
                      <div className="font-medium text-[#111827]">{row.stage}</div>
                      <div className="text-muted-foreground">
                        Applications: {row.count}
                      </div>
                      <div className="text-muted-foreground">
                        Drop-off vs prior stage: {row.dropOffPct}%
                      </div>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="count"
                name="Count"
                radius={[0, 4, 4, 0]}
                onClick={(chartData) => {
                  const row = chartData?.payload as
                    | DashboardData["recruitmentFunnel"][number]
                    | undefined;
                  if (row) router.push("/recruitment/pipeline");
                }}
              >
                {data.recruitmentFunnel.map((_, i) => (
                  <Cell key={i} fill={FUNNEL_BLUES[i] ?? "#1E40AF"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <p className="mt-2 text-center text-[11px] text-muted-foreground">
            Drop-off % compares each stage to the prior pipeline stage (current
            application counts).
          </p>
        </ReportCard>

        <ReportCard
          title="Headcount by department"
          description="Share of active workforce; click a slice to open the employee directory."
          csvData={deptPieCsv}
          csvFilename="headcount-by-department.csv"
          empty={data.headcountByDepartment.length === 0}
        >
          <div className="flex flex-col items-center gap-4 lg:flex-row lg:items-center lg:justify-center">
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={data.headcountByDepartment}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={88}
                  paddingAngle={1}
                  label={({ percent }) =>
                    `${((percent ?? 0) * 100).toFixed(0)}%`
                  }
                  onClick={(_data, index) => {
                    const row = data.headcountByDepartment[index as number];
                    if (row?.departmentId) {
                      router.push(
                        `/people/employees?department=${row.departmentId}`
                      );
                    }
                  }}
                >
                  {data.headcountByDepartment.map((_, i) => (
                    <Cell
                      key={i}
                      fill={CHART_COLORS[i % CHART_COLORS.length]}
                      className="cursor-pointer"
                    />
                  ))}
                </Pie>
                <Tooltip contentStyle={RECHARTS_TOOLTIP.contentStyle} />
              </PieChart>
            </ResponsiveContainer>
            <ul className="w-full max-w-xs space-y-2 text-xs lg:w-48">
              {data.headcountByDepartment.map((d, i) => {
                const pct =
                  headcountDeptTotal > 0
                    ? Math.round((d.value / headcountDeptTotal) * 1000) / 10
                    : 0;
                return (
                  <li
                    key={d.departmentId}
                    className="flex justify-between gap-2 border-b border-[#E2E8F0] pb-1"
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{
                          backgroundColor:
                            CHART_COLORS[i % CHART_COLORS.length],
                        }}
                      />
                      <span className="font-medium text-[#111827]">
                        {d.name}
                      </span>
                    </span>
                    <span className="text-muted-foreground">
                      {d.value} ({pct}%)
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </ReportCard>

        <ReportCard
          title="Contract expiry"
          description="Contracts ending within 90 days — urgency by days remaining."
          csvData={contractCsv}
          csvFilename="contract-expiry.csv"
          empty={data.contractExpiry.length === 0}
        >
          <ContractTable rows={data.contractExpiry} />
        </ReportCard>

        <ReportCard
          title="Onboarding completion"
          description="% of onboarding tasks completed on time (by hire cohort month)."
          csvData={onboardCsv}
          csvFilename="onboarding-completion.csv"
          empty={data.onboardingCohorts.length === 0}
        >
          <div className="flex max-h-[min(60vh,360px)] flex-col gap-4 overflow-y-auto pr-1">
            {data.onboardingCohorts.map((c) => {
              const barColor =
                c.completionPct >= 80
                  ? "bg-[#059669]"
                  : c.completionPct >= 50
                    ? "bg-[#D97706]"
                    : "bg-[#991B1B]";
              return (
                <div key={c.cohort}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-medium text-[#111827]">
                      {c.cohort}
                    </span>
                    <span className="text-muted-foreground">
                      {c.completionPct}% on time · {c.hires} hire(s)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                    <div
                      className={cn("h-full rounded-full transition-all", barColor)}
                      style={{ width: `${Math.min(100, c.completionPct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </ReportCard>

        <ReportCard
          title="Performance score distribution"
          description="Completed review scores in 1-point buckets with a reference curve overlay."
          filters={
            <Select
              value={reviewScoreKind}
              onValueChange={(v) =>
                setReviewScoreKind(v as "all" | "probation" | "appraisal")
              }
            >
              <SelectTrigger className="h-8 w-[200px] text-xs">
                <SelectValue placeholder="Review type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All review types</SelectItem>
                <SelectItem value="probation">Probation only</SelectItem>
                <SelectItem value="appraisal">Appraisal only</SelectItem>
              </SelectContent>
            </Select>
          }
          csvData={[
            ...histCsv,
            {
              scoreRange: "average_overall_score",
              count: data.avgOverallScore,
            },
          ]}
          csvFilename="performance-score-histogram.csv"
          empty={data.scoreHistogram.every((b) => b.count === 0)}
        >
          <p className="mb-2 text-xs text-muted-foreground">
            Avg overall score:{" "}
            <span className="font-medium text-[#111827]">
              {data.avgOverallScore}
            </span>
          </p>
          <ResponsiveContainer width="100%" height={250}>
            <ComposedChart data={scoreHistMerged}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="range" tick={AXIS_TICK} />
              <YAxis tick={AXIS_TICK} allowDecimals={false} />
              <Tooltip contentStyle={RECHARTS_TOOLTIP.contentStyle} />
              <Bar
                dataKey="count"
                name="Reviews"
                fill="#3B82F6"
                radius={[4, 4, 0, 0]}
              />
              <Line
                type="monotone"
                dataKey="bell"
                name="Trend"
                stroke="#94A3B8"
                strokeWidth={2}
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </ReportCard>

        <ReportCard
          title="Probation pass rate"
          description="Completed probation reviews by HR recommendation."
          csvData={probCsv}
          csvFilename="probation-recommendations.csv"
          empty={data.probationDonut.length === 0}
        >
          <div className="relative mx-auto max-w-md">
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={data.probationDonut}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={88}
                  paddingAngle={2}
                >
                  {data.probationDonut.map((seg) => (
                    <Cell
                      key={seg.key}
                      fill={
                        seg.key === "CONFIRM"
                          ? "#059669"
                          : seg.key === "EXTEND"
                            ? "#D97706"
                            : "#991B1B"
                      }
                    />
                  ))}
                </Pie>
                <Tooltip contentStyle={RECHARTS_TOOLTIP.contentStyle} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center pt-2">
              <div className="text-center">
                <div className="text-2xl font-semibold text-[#111827]">
                  {data.probationReviewTotal}
                </div>
                <div className="text-[10px] text-muted-foreground">
                  reviews
                </div>
              </div>
            </div>
          </div>
          <ul className="mx-auto mt-2 flex flex-wrap justify-center gap-3 text-xs text-muted-foreground">
            {data.probationDonut.map((seg) => (
              <li key={seg.key} className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{
                    backgroundColor:
                      seg.key === "CONFIRM"
                        ? "#059669"
                        : seg.key === "EXTEND"
                          ? "#D97706"
                          : "#991B1B",
                  }}
                />
                {seg.name} ({seg.value})
              </li>
            ))}
          </ul>
        </ReportCard>
      </div>
    </div>
  );
}
