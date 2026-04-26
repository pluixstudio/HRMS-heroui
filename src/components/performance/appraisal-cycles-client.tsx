"use client";

import * as React from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  BarChart2,
  Eye,
  Rocket,
  Trash2,
  XCircle,
} from "lucide-react";
import { AppraisalScopeType } from "@prisma/client";
import { trpc } from "@/lib/trpc/react";
import { useDepartments } from "@/hooks/useDepartments";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/layout/PageHeader";
import { DatePicker } from "@/components/ui/date-picker";

export function AppraisalCyclesClient() {
  const utils = trpc.useUtils();
  const { data: cycles, isLoading } =
    trpc.performance.listAppraisalCycles.useQuery();
  const { data: departments } = useDepartments();
  const { data: employeePage } = trpc.employees.list.useQuery({
    page: 1,
    pageSize: 100,
    status: "ACTIVE",
  });

  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [fromDate, setFromDate] = React.useState<Date | undefined>();
  const [toDate, setToDate] = React.useState<Date | undefined>();
  const [scope, setScope] = React.useState<
    "ALL" | "DEPARTMENTS" | "SPECIFIC_EMPLOYEES"
  >("ALL");
  const [deptIds, setDeptIds] = React.useState<string[]>([]);
  const [empIds, setEmpIds] = React.useState<string[]>([]);
  const [selfAssessment, setSelfAssessment] = React.useState(true);
  const [managerReview, setManagerReview] = React.useState(true);
  const [launchImmediately, setLaunchImmediately] = React.useState(false);

  const createMut = trpc.performance.createAppraisalCycle.useMutation({
    onSuccess: () => {
      toast.success("Cycle created");
      setOpen(false);
      resetForm();
      void utils.performance.listAppraisalCycles.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const launchMut = trpc.performance.launchAppraisalCycle.useMutation({
    onSuccess: (r) => {
      toast.success(
        `Cycle launched — ${r.participants} participant(s) notified (in-app)`
      );
      void utils.performance.listAppraisalCycles.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const closeMut = trpc.performance.closeAppraisalCycle.useMutation({
    onSuccess: () => {
      toast.success("Cycle closed — reviews are locked");
      void utils.performance.listAppraisalCycles.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const deleteMut = trpc.performance.deleteAppraisalCycle.useMutation({
    onSuccess: () => {
      toast.success("Draft cycle deleted");
      void utils.performance.listAppraisalCycles.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  function resetForm() {
    setName("");
    setFromDate(undefined);
    setToDate(undefined);
    setScope("ALL");
    setDeptIds([]);
    setEmpIds([]);
    setSelfAssessment(true);
    setManagerReview(true);
    setLaunchImmediately(false);
  }

  function toggleDept(id: string) {
    setDeptIds((d) =>
      d.includes(id) ? d.filter((x) => x !== id) : [...d, id]
    );
  }

  function toggleEmp(id: string) {
    setEmpIds((d) =>
      d.includes(id) ? d.filter((x) => x !== id) : [...d, id]
    );
  }

  function cycleStatusBadge(s: string) {
    switch (s) {
      case "DRAFT":
        return "border-transparent bg-[#F3F4F6] text-[#6B7280]";
      case "ACTIVE":
        return "border-transparent bg-[#D1FAE5] text-[#065F46]";
      case "CLOSED":
        return "border-transparent bg-[#E5E7EB] text-[#374151]";
      default:
        return "";
    }
  }

  function cycleStatusLabel(s: string) {
    switch (s) {
      case "DRAFT":
        return "Draft";
      case "ACTIVE":
        return "Active";
      case "CLOSED":
        return "Closed";
      default:
        return s;
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Appraisal cycles"
        description="Create and manage performance review cycles."
        actions={
          <Button
            type="button"
            variant="primary"
            className="h-9 px-4 text-sm"
            onClick={() => setOpen(true)}
          >
            Create cycle
          </Button>
        }
      />

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-48 rounded-xl" />
          ))}
        </div>
      ) : cycles?.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cycles.map((c) => (
            <li
              key={c.id}
              className="flex flex-col rounded-xl border border-border bg-card p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-semibold leading-tight">{c.name}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {format(c.periodStart, "d MMM yyyy")} –{" "}
                    {format(c.periodEnd, "d MMM yyyy")}
                  </p>
                </div>
                <Badge className={cn("shrink-0", cycleStatusBadge(c.status))}>
                  {cycleStatusLabel(c.status)}
                </Badge>
              </div>

              <p className="mt-4 text-sm text-muted-foreground">
                <span className="font-medium text-foreground">
                  {c.participantCount}
                </span>{" "}
                participants
              </p>

              <div className="mt-3 space-y-1">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Completion</span>
                  <span className="tabular-nums">{c.completionPct}%</span>
                </div>
                <Progress value={c.completionPct} className="h-2" />
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
                {c.status === "DRAFT" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    isDisabled={launchMut.isPending}
                    onClick={() => launchMut.mutate({ id: c.id })}
                  >
                    <Rocket className="mr-1 size-3.5" aria-hidden />
                    Launch
                  </Button>
                ) : null}
                <Link
                  href={`/performance/appraisals/${c.id}`}
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "font-semibold inline-flex items-center gap-1"
                  )}
                >
                  <Eye className="size-3.5 shrink-0" aria-hidden />
                  {c.status === "DRAFT" ? "View" : "View results"}
                </Link>
                {c.status === "ACTIVE" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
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
                      closeMut.mutate({ id: c.id });
                    }}
                  >
                    <XCircle className="mr-1 size-3.5" aria-hidden />
                    Close
                  </Button>
                ) : null}
                {c.status === "DRAFT" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    isDisabled={deleteMut.isPending}
                    onClick={() => {
                      if (
                        typeof window !== "undefined" &&
                        !window.confirm("Delete this draft cycle?")
                      ) {
                        return;
                      }
                      deleteMut.mutate({ id: c.id });
                    }}
                  >
                    <Trash2 className="mr-1 size-3.5" aria-hidden />
                    Delete
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <BarChart2 className="h-12 w-12 text-gray-300" aria-hidden />
          <h2 className="mt-4 text-base font-medium text-gray-900">
            No appraisal cycles
          </h2>
          <p className="mt-2 max-w-md text-sm text-gray-500">
            Create a cycle to start an appraisal round.
          </p>
          <Button
            type="button"
            className="mt-6 h-9 px-4 text-sm"
            onClick={() => setOpen(true)}
          >
            Create cycle
          </Button>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold text-gray-900">
              Create appraisal cycle
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="cyc-name">Cycle name</Label>
              <Input
                id="cyc-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="FY2026 Mid-year"
              />
            </div>
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1 space-y-2">
                <Label htmlFor="cyc-from">Period start</Label>
                <DatePicker
                  id="cyc-from"
                  value={fromDate}
                  onChange={setFromDate}
                  placeholder="Start date"
                  className="h-9 w-full rounded-lg border border-gray-200 px-3 text-sm"
                />
              </div>
              <span className="mt-5 shrink-0 text-gray-400" aria-hidden>
                →
              </span>
              <div className="min-w-0 flex-1 space-y-2">
                <Label htmlFor="cyc-to">Period end</Label>
                <DatePicker
                  id="cyc-to"
                  value={toDate}
                  onChange={setToDate}
                  placeholder="End date"
                  className="h-9 w-full rounded-lg border border-gray-200 px-3 text-sm"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Scope</Label>
              <Select
                value={scope}
                onValueChange={(v) =>
                  setScope(v as "ALL" | "DEPARTMENTS" | "SPECIFIC_EMPLOYEES")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All employees</SelectItem>
                  <SelectItem value="DEPARTMENTS">By department</SelectItem>
                  <SelectItem value="SPECIFIC_EMPLOYEES">
                    Specific employees
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            {scope === "DEPARTMENTS" ? (
              <div className="max-h-40 space-y-2 overflow-y-auto rounded-md border border-border p-3">
                <p className="text-xs text-muted-foreground">
                  Select departments (multi-select)
                </p>
                {(departments ?? []).map((d) => (
                  <label
                    key={d.id}
                    className="flex items-center gap-2 text-sm"
                  >
                    <Checkbox
                      checked={deptIds.includes(d.id)}
                      onCheckedChange={() => toggleDept(d.id)}
                    />
                    {d.name}
                  </label>
                ))}
              </div>
            ) : null}
            {scope === "SPECIFIC_EMPLOYEES" ? (
              <div className="max-h-48 space-y-2 overflow-y-auto rounded-md border border-border p-3">
                <p className="text-xs text-muted-foreground">
                  Select employees (showing first 100 active)
                </p>
                {(employeePage?.items ?? []).map((e) => (
                  <label
                    key={e.id}
                    className="flex items-center gap-2 text-sm"
                  >
                    <Checkbox
                      checked={empIds.includes(e.id)}
                      onCheckedChange={() => toggleEmp(e.id)}
                    />
                    {e.firstName} {e.lastName}
                  </label>
                ))}
              </div>
            ) : null}
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={selfAssessment}
                onCheckedChange={(v) => setSelfAssessment(v === true)}
              />
              Enable self-assessment
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={managerReview}
                onCheckedChange={(v) => setManagerReview(v === true)}
              />
              Enable manager review
            </label>
            <div className="space-y-1">
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={launchImmediately}
                  onCheckedChange={(v) => setLaunchImmediately(v === true)}
                />
                Launch immediately after create
              </label>
              <p className="ml-6 text-xs text-amber-600">
                This will notify all employees immediately.
              </p>
            </div>
          </div>
          <DialogFooter className="gap-3 sm:gap-3">
            <Button
              type="button"
              variant="outline"
              className="h-9"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="h-9 bg-green-600 hover:bg-green-700"
              isDisabled={createMut.isPending}
              onClick={() => {
                if (!name.trim() || !fromDate || !toDate) {
                  toast.error("Name and dates are required");
                  return;
                }
                const scopeType =
                  scope === "ALL"
                    ? AppraisalScopeType.ALL
                    : scope === "DEPARTMENTS"
                      ? AppraisalScopeType.DEPARTMENTS
                      : AppraisalScopeType.SPECIFIC_EMPLOYEES;
                createMut.mutate({
                  name: name.trim(),
                  periodStart: new Date(`${format(fromDate, "yyyy-MM-dd")}T12:00:00`),
                  periodEnd: new Date(`${format(toDate, "yyyy-MM-dd")}T12:00:00`),
                  scopeType,
                  departmentIds:
                    scope === "DEPARTMENTS" ? deptIds : [],
                  targetEmployeeIds:
                    scope === "SPECIFIC_EMPLOYEES" ? empIds : [],
                  selfAssessmentEnabled: selfAssessment,
                  managerReviewEnabled: managerReview,
                  launchImmediately,
                });
              }}
            >
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
