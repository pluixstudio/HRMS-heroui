"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  endOfMonth,
  endOfWeek,
  isWithinInterval,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import {
  ClipboardList,
  Download,
  MoreHorizontal,
  RefreshCw,
} from "lucide-react";
import { PerformanceReviewType } from "@prisma/client";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@/server/routers/_root";
import { trpc } from "@/lib/trpc/react";
import { useDepartments } from "@/hooks/useDepartments";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/PageHeader";
import { SearchInput } from "@/components/layout/search-input";
import { FilterDropdown } from "@/components/layout/filter-dropdown";
import { SelectItem } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";
import { format } from "date-fns";

type Filter =
  | "all"
  | "due_week"
  | "due_month"
  | "overdue"
  | "completed";

type RouterOutputs = inferRouterOutputs<AppRouter>;
type ProbationRow =
  RouterOutputs["performance"]["listProbationMilestones"][number];

function csvEscape(v: string) {
  if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

function probationMilestoneLabel(type: PerformanceReviewType) {
  switch (type) {
    case PerformanceReviewType.PROBATION_30:
      return "30-day review";
    case PerformanceReviewType.PROBATION_60:
      return "60-day review";
    case PerformanceReviewType.PROBATION_90:
      return "90-day review";
    default:
      return String(type).replace(/_/g, " ");
  }
}

function scheduleBadgeForRow(r: ProbationRow) {
  if (r.completed) {
    return {
      label: "Complete",
      className:
        "border-transparent bg-[#D1FAE5] font-medium text-[#065F46]",
    };
  }
  const d = r.daysRemaining;
  if (d != null && d < 0) {
    return {
      label: "Overdue",
      className:
        "border-transparent bg-[#FEE2E2] font-medium text-[#991B1B]",
    };
  }
  if (d != null && d <= 7) {
    return {
      label: "Due soon",
      className:
        "border-transparent bg-[#FEF3C7] font-medium text-[#92400E]",
    };
  }
  return {
    label: "Scheduled",
    className:
      "border-transparent bg-[#E8F5E9] font-medium text-[#2E7D32]",
  };
}

function daysLeftDisplay(r: ProbationRow) {
  if (r.completed) return { text: "Done", className: "text-[#065F46]" };
  const d = r.daysRemaining;
  if (d == null) return { text: "—", className: "" };
  if (d < 0) {
    return {
      text: `${Math.abs(d)} days ago`,
      className: "font-medium text-[#991B1B]",
    };
  }
  return { text: `${d} days`, className: "" };
}

function exportProbationCsv(rows: ProbationRow[]) {
  const headers = [
    "Employee",
    "Start date",
    "Review type",
    "Review due",
    "Days left",
    "Status",
  ];
  const lines = [
    headers.join(","),
    ...rows.map((r) => {
      const badge = scheduleBadgeForRow(r);
      const days = daysLeftDisplay(r);
      return [
        csvEscape(r.employeeName),
        csvEscape(format(r.startDate, "yyyy-MM-dd")),
        csvEscape(probationMilestoneLabel(r.reviewType)),
        csvEscape(format(r.dueDate, "yyyy-MM-dd")),
        csvEscape(days.text === "Done" ? "Complete" : days.text),
        csvEscape(badge.label),
      ].join(",");
    }),
  ];
  const blob = new Blob([lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `probation-${format(new Date(), "yyyy-MM-dd")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  toast.success("Export started");
}

export function ProbationListClient() {
  const router = useRouter();
  const [filter, setFilter] = React.useState<Filter>("all");
  const [departmentId, setDepartmentId] = React.useState<string>("all");
  const [searchInput, setSearchInput] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput.trim()), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { data: departments } = useDepartments();
  const { data: rows, isLoading } = trpc.performance.listProbationMilestones.useQuery({
    departmentId:
      departmentId === "all" ? undefined : departmentId,
    search: debouncedSearch || undefined,
  });

  const utils = trpc.useUtils();
  const ensure = trpc.performance.ensureProbationReview.useMutation({
    onError: (e) => toast.error(e.message ?? "Failed"),
  });
  const syncAll = trpc.performance.syncAllProbationReviews.useMutation({
    onSuccess: (r) => {
      toast.success(
        r.created
          ? `Synced ${r.created} new review(s)`
          : "All probation reviews already exist"
      );
      void utils.performance.listProbationMilestones.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Sync failed"),
  });
  const markComplete = trpc.performance.markProbationReviewComplete.useMutation({
    onSuccess: () => {
      toast.success("Marked complete");
      void utils.performance.listProbationMilestones.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const filtered = React.useMemo(() => {
    if (!rows) return [];
    const now = new Date();
    const ws = startOfWeek(now, { weekStartsOn: 1 });
    const we = endOfWeek(now, { weekStartsOn: 1 });
    const ms = startOfMonth(now);
    const me = endOfMonth(now);

    return rows.filter((r) => {
      if (filter === "completed") return r.completed;
      if (filter === "overdue") return r.urgency === "overdue" && !r.completed;
      if (filter === "due_week") {
        if (r.completed) return false;
        return isWithinInterval(r.dueDate, { start: ws, end: we });
      }
      if (filter === "due_month") {
        if (r.completed) return false;
        return isWithinInterval(r.dueDate, { start: ms, end: me });
      }
      return true;
    });
  }, [rows, filter]);

  const hasAnyRows = (rows?.length ?? 0) > 0;

  async function openReview(
    r: NonNullable<typeof rows>[number],
    mode: "start" | "view"
  ) {
    try {
      if (mode === "view") {
        if (!r.reviewId) {
          toast.error("No review record yet — use Start review");
          return;
        }
        router.push(`/performance/probation/${r.reviewId}`);
        return;
      }
      const id =
        r.reviewId ??
        (
          await ensure.mutateAsync({
            employeeId: r.employeeId,
            reviewType: r.reviewType,
          })
        ).id;
      router.push(`/performance/probation/${id}`);
    } catch {
      /* toast from mutation */
    }
  }

  const tabs: { id: Filter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "due_week", label: "Due this week" },
    { id: "due_month", label: "Due this month" },
    { id: "overdue", label: "Overdue" },
    { id: "completed", label: "Complete" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Probation reviews"
        description="30, 60, and 90 day milestone reviews."
        actions={
          <button
            type="button"
            disabled={syncAll.isPending}
            onClick={() => syncAll.mutate()}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-gray-200 px-3 text-sm hover:bg-gray-50 disabled:pointer-events-none disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={cn(syncAll.isPending && "animate-spin")}
              aria-hidden
            />
            Sync reviews
          </button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-white p-4">
        <SearchInput
          id="prob-search"
          placeholder="Employee name"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          aria-label="Search employees"
        />
        <FilterDropdown
          value={filter}
          onValueChange={(v) => setFilter(v as Filter)}
          placeholder="View"
          aria-label="Probation view"
        >
          {tabs.map((t) => (
            <SelectItem key={t.id} value={t.id}>
              {t.label}
            </SelectItem>
          ))}
        </FilterDropdown>
        <FilterDropdown
          value={departmentId}
          onValueChange={setDepartmentId}
          placeholder="Department"
          aria-label="Department"
        >
          <SelectItem value="all">All departments</SelectItem>
          {(departments ?? []).map((d) => (
            <SelectItem key={d.id} value={d.id}>
              {d.name}
            </SelectItem>
          ))}
        </FilterDropdown>
        <Button
          type="button"
          variant="outline"
          className="ml-auto h-9 shrink-0 whitespace-nowrap px-3 text-sm"
          onClick={() => exportProbationCsv(filtered)}
          isDisabled={!filtered.length}
        >
          <Download className="mr-2 size-4 shrink-0" aria-hidden />
          Export CSV
        </Button>
      </div>

      <div className="relative overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Employee
              </TableHead>
              <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Start date
              </TableHead>
              <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Review type
              </TableHead>
              <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Review due
              </TableHead>
              <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Days left
              </TableHead>
              <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Status
              </TableHead>
              <TableHead className="w-[72px] text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 7 }).map((_, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-4 w-24" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : filtered.length ? (
              filtered.map((r) => {
                const initials = r.employeeName
                  .split(" ")
                  .map((p) => p[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase();
                const sched = scheduleBadgeForRow(r);
                const daysLeft = daysLeftDisplay(r);
                return (
                  <TableRow
                    key={r.key}
                    className={cn(
                      "transition-colors",
                      !r.completed &&
                        r.urgency === "overdue" &&
                        "border-l-4 border-l-[#991B1B]",
                      !r.completed &&
                        r.urgency === "due_soon" &&
                        "border-l-4 border-l-[#D97706]",
                      r.completed && "bg-muted/40 opacity-80"
                    )}
                  >
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="size-9">
                          {r.avatarUrl ? (
                            <AvatarImage src={r.avatarUrl} alt="" />
                          ) : null}
                          <AvatarFallback className="text-xs">{initials}</AvatarFallback>
                        </Avatar>
                        <p className="font-medium">{r.employeeName}</p>
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                      {format(r.startDate, "d MMM yyyy")}
                    </TableCell>
                    <TableCell className="text-sm">
                      <span
                        className="cursor-default border-b border-dotted border-muted-foreground/40"
                        title={`Probation length: ${r.probationLength}`}
                      >
                        {probationMilestoneLabel(r.reviewType)}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm">
                      {format(r.dueDate, "d MMM yyyy")}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "tabular-nums text-sm",
                        daysLeft.className
                      )}
                    >
                      {r.completed ? (
                        <span className="inline-flex items-center gap-1 text-[#065F46]">
                          <span aria-hidden>✓</span>
                          Done
                        </span>
                      ) : (
                        daysLeft.text
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={cn("font-normal", sched.className)}
                      >
                        {sched.label}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            className={cn(
                              buttonVariants({
                                variant: "ghost",
                                size: "md",
                                isIconOnly: true,
                              }),
                              "font-semibold size-8"
                            )}
                            aria-label="Row actions"
                            title="Start Review, View Review, Mark Complete"
                          >
                            <MoreHorizontal className="size-4" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => void openReview(r, "start")}
                            >
                              Start Review
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={!r.reviewId}
                              onClick={() => void openReview(r, "view")}
                            >
                              View Review
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={
                                !r.reviewId ||
                                r.completed ||
                                !r.managerSubmittedAt ||
                                markComplete.isPending
                              }
                              onClick={() => {
                                if (!r.reviewId) return;
                                markComplete.mutate({ id: r.reviewId });
                              }}
                            >
                              Mark Complete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={7} className="h-40 p-0">
                  {!isLoading && !hasAnyRows ? (
                    <EmptyState
                      icon={ClipboardList}
                      title="No probation reviews scheduled"
                      description="No active employees are on a probation plan, or sync has not been run yet."
                      actionLabel="Sync reviews"
                      onAction={() => syncAll.mutate()}
                    />
                  ) : (
                    <EmptyState
                      icon={ClipboardList}
                      title="No matching reviews"
                      description="Try another filter, search, or department."
                      actionLabel="Reset filters"
                      onAction={() => {
                        setFilter("all");
                        setDepartmentId("all");
                        setSearchInput("");
                      }}
                    />
                  )}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {ensure.isPending ? (
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Opening review…
        </p>
      ) : null}
    </div>
  );
}
