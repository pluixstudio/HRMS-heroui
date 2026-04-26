"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { format } from "date-fns";
import { Bell, XCircle } from "lucide-react";
import { PerformanceReviewStatus } from "@prisma/client";
import { trpc } from "@/lib/trpc/react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type RowStatus = "all" | "complete" | "pending_self" | "pending_manager";

export function AppraisalCycleDetailClient() {
  const params = useParams();
  const id = typeof params.id === "string" ? params.id : "";

  const { data, isLoading } = trpc.performance.getAppraisalCycleById.useQuery(
    { id },
    { enabled: !!id }
  );

  const utils = trpc.useUtils();
  const remindMut = trpc.performance.remindAppraisalCycleIncomplete.useMutation({
    onSuccess: (r) => {
      toast.success(
        r.reminded
          ? `Sent ${r.reminded} reminder notification(s)`
          : "No incomplete participants"
      );
      void utils.performance.getAppraisalCycleById.invalidate({ id });
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const closeMut = trpc.performance.closeAppraisalCycle.useMutation({
    onSuccess: () => {
      toast.success("Cycle closed");
      void utils.performance.getAppraisalCycleById.invalidate({ id });
      void utils.performance.listAppraisalCycles.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const [deptFilter, setDeptFilter] = React.useState<string>("all");
  const [statusFilter, setStatusFilter] = React.useState<RowStatus>("all");

  const departments = React.useMemo(() => {
    if (!data?.cycle.reviews.length) return [];
    const m = new Map<string, string>();
    for (const r of data.cycle.reviews) {
      const d = r.employee.department;
      if (d) m.set(d.id, d.name);
    }
    return [...m.entries()].map(([did, name]) => ({ id: did, name }));
  }, [data?.cycle.reviews]);

  const filteredReviews = React.useMemo(() => {
    const revs = data?.cycle.reviews ?? [];
    return revs.filter((r) => {
      if (deptFilter !== "all" && r.employee.department?.id !== deptFilter) {
        return false;
      }
      if (statusFilter === "all") return true;
      const complete = r.status === PerformanceReviewStatus.COMPLETE;
      if (statusFilter === "complete") return complete;
      if (statusFilter === "pending_self") {
        return (
          data?.cycle.selfAssessmentEnabled &&
          !r.employeeSubmittedAt &&
          !complete
        );
      }
      if (statusFilter === "pending_manager") {
        return !r.managerSubmittedAt && !complete;
      }
      return true;
    });
  }, [data?.cycle.reviews, data?.cycle.selfAssessmentEnabled, deptFilter, statusFilter]);

  if (!id) {
    return (
      <div className="text-sm text-muted-foreground">Invalid cycle.</div>
    );
  }

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  const { cycle, stats } = data;
  const isActive = cycle.status === "ACTIVE";

  function managerLabel(r: (typeof cycle.reviews)[number]) {
    const emp = r.reviewer.employee;
    if (emp) return `${emp.firstName} ${emp.lastName}`;
    return r.reviewer.email;
  }

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/performance/appraisals"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "font-semibold -ml-2 mb-2 inline-flex"
          )}
        >
          ← Back to cycles
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{cycle.name}</h1>
            <p className="text-sm text-muted-foreground">
              {format(cycle.periodStart, "d MMM yyyy")} –{" "}
              {format(cycle.periodEnd, "d MMM yyyy")} ·{" "}
              <Badge variant="outline" className="ml-1 font-normal">
                {cycle.status === "DRAFT"
                  ? "Draft"
                  : cycle.status === "ACTIVE"
                    ? "Active"
                    : "Closed"}
              </Badge>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {isActive ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  isDisabled={remindMut.isPending}
                  onClick={() => remindMut.mutate({ id })}
                >
                  <Bell className="mr-2 size-4" aria-hidden />
                  Remind incomplete
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  isDisabled={closeMut.isPending}
                  onClick={() => {
                    if (
                      typeof window !== "undefined" &&
                      !window.confirm(
                        "Close this cycle? All reviews will be locked."
                      )
                    ) {
                      return;
                    }
                    closeMut.mutate({ id });
                  }}
                >
                  <XCircle className="mr-2 size-4" aria-hidden />
                  Close cycle
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Participants", value: stats.total },
          { label: "Submitted (complete)", value: stats.complete },
          {
            label: "Pending",
            value: Math.max(0, stats.total - stats.complete),
          },
          {
            label: "Avg score",
            value:
              stats.avgScore != null ? stats.avgScore.toFixed(1) : "—",
          },
        ].map((c) => (
          <div
            key={c.label}
            className="rounded-xl border border-border bg-card p-4 shadow-sm"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {c.label}
            </p>
            <p className="mt-2 text-2xl font-semibold tabular-nums">{c.value}</p>
          </div>
        ))}
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="w-full sm:w-[220px]">
            <p className="mb-1 text-xs text-muted-foreground">Department</p>
            <Select value={deptFilter} onValueChange={setDeptFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All departments</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="w-full sm:w-[220px]">
            <p className="mb-1 text-xs text-muted-foreground">Status</p>
            <Select
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v as RowStatus)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="pending_self">Pending self-assessment</SelectItem>
                <SelectItem value="pending_manager">Pending manager</SelectItem>
                <SelectItem value="complete">Complete</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="text-xs uppercase text-muted-foreground">
                  Employee
                </TableHead>
                <TableHead className="text-xs uppercase text-muted-foreground">
                  Manager
                </TableHead>
                <TableHead className="text-xs uppercase text-muted-foreground">
                  Self-assessment
                </TableHead>
                <TableHead className="text-xs uppercase text-muted-foreground">
                  Manager review
                </TableHead>
                <TableHead className="text-xs uppercase text-muted-foreground">
                  Overall
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredReviews.length ? (
                filteredReviews.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">
                      {r.employee.firstName} {r.employee.lastName}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {managerLabel(r)}
                    </TableCell>
                    <TableCell>
                      {!cycle.selfAssessmentEnabled ? (
                        <span className="text-xs text-muted-foreground">Off</span>
                      ) : r.employeeSubmittedAt ? (
                        <Badge
                          className={cn(
                            "border-transparent bg-[#D1FAE5] font-normal text-[#065F46]"
                          )}
                        >
                          Submitted
                        </Badge>
                      ) : (
                        <Badge
                          className={cn(
                            "border-transparent bg-[#FEF3C7] font-normal text-[#92400E]"
                          )}
                        >
                          Pending
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {r.managerSubmittedAt ? (
                        <Badge
                          className={cn(
                            "border-transparent bg-[#D1FAE5] font-normal text-[#065F46]"
                          )}
                        >
                          Submitted
                        </Badge>
                      ) : (
                        <Badge
                          className={cn(
                            "border-transparent bg-[#FEF3C7] font-normal text-[#92400E]"
                          )}
                        >
                          Pending
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="tabular-nums text-sm">
                      {Number(r.overallScore).toFixed(1)}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="h-24 text-center text-sm text-muted-foreground"
                  >
                    No participants match these filters.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}
