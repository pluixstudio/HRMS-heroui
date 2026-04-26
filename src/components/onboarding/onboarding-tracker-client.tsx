"use client";

import * as React from "react";
import { format, formatDistanceToNow } from "date-fns";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  ChevronDown,
  Circle,
  Download,
  ListChecks,
  MoreHorizontal,
  Users,
} from "lucide-react";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@/server/routers/_root";
import { trpc } from "@/lib/trpc/react";
import { useDepartments } from "@/hooks/useDepartments";
import { Button } from "@/components/ui/button";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { PageHeader } from "@/components/layout/PageHeader";
import { SearchInput } from "@/components/layout/search-input";
import { FilterDropdown } from "@/components/layout/filter-dropdown";
import { SelectItem } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type TrackerRow =
  inferRouterOutputs<AppRouter>["onboarding"]["employeeOnboarding"]["trackerList"]["items"][number];

function csvEscape(v: string) {
  if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

function exportOnboardingCsv(rows: TrackerRow[]) {
  const headers = [
    "Employee",
    "Email",
    "Department",
    "Workflow",
    "Progress %",
    "Tasks",
    "Overdue",
    "Started",
  ];
  const lines = [
    headers.join(","),
    ...rows.map((r) => {
      const name =
        r.preferredName?.trim() || `${r.firstName} ${r.lastName}`;
      return [
        csvEscape(name),
        csvEscape(r.email),
        csvEscape(r.departmentName),
        csvEscape(r.workflowName ?? ""),
        csvEscape(String(r.completionPercent)),
        csvEscape(`${r.completedTasks}/${r.totalTasks}`),
        csvEscape(String(r.overdueCount)),
        csvEscape(format(r.startDate, "yyyy-MM-dd")),
      ].join(",");
    }),
  ];
  const blob = new Blob([lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `onboarding-${format(new Date(), "yyyy-MM-dd")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  toast.success("Export started");
}

export function OnboardingTrackerClient() {
  const [search, setSearch] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const [departmentId, setDepartmentId] = React.useState("all");
  const [workflowId, setWorkflowId] = React.useState("all");

  const { data: departments } = useDepartments();
  const { data: workflowList = [] } =
    trpc.onboarding.workflows.list.useQuery();

  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  React.useEffect(() => {
    setPage(1);
  }, [debounced, departmentId, workflowId]);

  const listQuery = trpc.onboarding.employeeOnboarding.trackerList.useQuery({
    search: debounced || undefined,
    page,
    pageSize: 15,
    departmentId: departmentId === "all" ? undefined : departmentId,
    workflowId: workflowId === "all" ? undefined : workflowId,
  });

  const detailQuery = trpc.onboarding.employeeOnboarding.trackerDetail.useQuery(
    { employeeId: expandedId! },
    { enabled: !!expandedId }
  );

  const adminOverride = trpc.onboarding.employeeOnboarding.adminOverride.useMutation({
    onSuccess: () => {
      toast.success("Task marked complete");
      void detailQuery.refetch();
      void listQuery.refetch();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const sendReminder = trpc.onboarding.employeeOnboarding.sendReminder.useMutation({
    onSuccess: () => toast.success("Reminder sent"),
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const sendTaskReminder =
    trpc.onboarding.employeeOnboarding.sendTaskReminder.useMutation({
      onSuccess: () => toast.success("Task reminder sent"),
      onError: (e) => toast.error(e.message ?? "Failed"),
    });

  function toggleRow(id: string) {
    setExpandedId((prev) => (prev === id ? null : id));
  }

  const trackerItems = listQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Active onboarding"
        description="Employees currently completing onboarding."
      />

      <PageToolbar
        actions={
          <Button
            type="button"
            variant="outline"
            className="whitespace-nowrap"
            onClick={() => exportOnboardingCsv(trackerItems)}
            isDisabled={!trackerItems.length}
          >
            <Download className="mr-2 size-4 shrink-0" aria-hidden />
            Export CSV
          </Button>
        }
      >
        <SearchInput
          placeholder="Search by name or email…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          aria-label="Search onboarding"
        />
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
        <FilterDropdown
          value={workflowId}
          onValueChange={setWorkflowId}
          placeholder="Workflow"
          aria-label="Workflow"
        >
          <SelectItem value="all">All workflows</SelectItem>
          {workflowList.map((w) => (
            <SelectItem key={w.id} value={w.id}>
              {w.name}
            </SelectItem>
          ))}
        </FilterDropdown>
      </PageToolbar>

      {listQuery.isLoading ? (
        <Skeleton className="h-64 w-full rounded-lg" />
      ) : (
        <div className="rounded-xl border border-border bg-card shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-10" />
                <TableHead>Employee</TableHead>
                <TableHead>Workflow</TableHead>
                <TableHead>Progress</TableHead>
                <TableHead>Overdue</TableHead>
                <TableHead>Started</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {listQuery.data?.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-auto border-0 p-0">
                    <EmptyState
                      className="w-full border-0 bg-transparent py-12 shadow-none"
                      icon={Users}
                      title="No active onboarding"
                      description="No employees are in an onboarding workflow right now."
                    />
                  </TableCell>
                </TableRow>
              ) : (
                listQuery.data?.items.map((row) => {
                  const open = expandedId === row.id;
                  const display =
                    row.preferredName?.trim() ||
                    `${row.firstName} ${row.lastName}`;
                  const initials = `${row.firstName[0] ?? ""}${row.lastName[0] ?? ""}`;
                  return (
                    <React.Fragment key={row.id}>
                      <TableRow
                        className={cn(
                          "cursor-pointer transition-colors hover:bg-green-50",
                          open && "bg-muted/30"
                        )}
                        onClick={() => toggleRow(row.id)}
                      >
                        <TableCell className="w-10 align-middle">
                          <ChevronDown
                            className={cn(
                              "size-4 text-muted-foreground transition-transform",
                              open && "rotate-180"
                            )}
                          />
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="size-9">
                              {row.avatarUrl ? (
                                <AvatarImage src={row.avatarUrl} alt="" />
                              ) : null}
                              <AvatarFallback className="text-xs">
                                {initials}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="font-medium">{display}</p>
                              <p className="text-xs text-muted-foreground">
                                Start {format(row.startDate, "d MMM yyyy")}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {row.workflowName ?? "—"}
                        </TableCell>
                        <TableCell>
                          <div className="flex max-w-[200px] flex-col gap-1">
                            <Progress
                              value={row.completionPercent}
                              className="h-2"
                            />
                            <span className="text-xs text-muted-foreground">
                              {row.completedTasks}/{row.totalTasks} tasks
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {row.overdueCount > 0 ? (
                            <Badge variant="destructive" className="tabular-nums">
                              {row.overdueCount}
                            </Badge>
                          ) : null}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                          {formatDistanceToNow(row.createdAt, {
                            addSuffix: true,
                          })}
                        </TableCell>
                        <TableCell
                          className="text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex justify-end">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  type="button"
                                  variant="outline"
                                  isIconOnly
                                  className="h-8 w-8"
                                  aria-label={`Actions for ${display}`}
                                >
                                  <MoreHorizontal className="size-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={() => toggleRow(row.id)}
                                >
                                  <ListChecks className="mr-2 size-4" />
                                  View tasks
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  disabled={sendReminder.isPending}
                                  onClick={() =>
                                    sendReminder.mutate({
                                      employeeId: row.id,
                                    })
                                  }
                                >
                                  <Bell className="mr-2 size-4" />
                                  Send reminder
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </TableCell>
                      </TableRow>
                      {open ? (
                        <TableRow className="hover:bg-transparent">
                          <TableCell colSpan={7} className="bg-muted/20 p-0">
                            <div className="border-t border-border p-4">
                              {detailQuery.isLoading ? (
                                <Skeleton className="h-40 w-full" />
                              ) : detailQuery.data ? (
                                <ul className="space-y-3">
                                  {detailQuery.data.tasks.map((t) => (
                                    <li
                                      key={t.id}
                                      className="flex flex-wrap items-start gap-3 rounded-lg border border-border bg-card p-3 text-sm"
                                    >
                                      <div className="mt-0.5 shrink-0">
                                        {t.status === "COMPLETE" ? (
                                          <CheckCircle2 className="size-5 text-[#065F46]" />
                                        ) : t.overdue ? (
                                          <AlertCircle
                                            className="size-5 text-[#991B1B]"
                                            aria-hidden
                                          />
                                        ) : (
                                          <Circle className="size-5 text-muted-foreground" />
                                        )}
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <p className="font-medium">
                                          {t.taskName}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                          Assignee:{" "}
                                          {t.assigneeType.replace(/_/g, " ")}
                                          {" · "}
                                          Due{" "}
                                          {format(t.dueDate, "d MMM yyyy")}
                                          {" · "}
                                          {t.status === "COMPLETE"
                                            ? "Complete"
                                            : t.overdue
                                              ? "Overdue"
                                              : "To do"}
                                        </p>
                                      </div>
                                      <div className="flex flex-wrap gap-2">
                                        {t.status === "PENDING" ? (
                                          <>
                                            <Button
                                              type="button"
                                              size="sm"
                                              variant="outline"
                                              isDisabled={adminOverride.isPending}
                                              onClick={() =>
                                                adminOverride.mutate({
                                                  employeeTaskId: t.id,
                                                })
                                              }
                                            >
                                              Mark complete
                                            </Button>
                                            {t.overdue ? (
                                              <Button
                                                type="button"
                                                size="sm"
                                                variant="secondary"
                                                isDisabled={
                                                  sendTaskReminder.isPending
                                                }
                                                onClick={() =>
                                                  sendTaskReminder.mutate({
                                                    employeeTaskId: t.id,
                                                  })
                                                }
                                              >
                                                <Bell className="mr-1 size-3.5" />
                                                Remind
                                              </Button>
                                            ) : null}
                                          </>
                                        ) : null}
                                      </div>
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="text-sm text-muted-foreground">
                                  Could not load tasks.
                                </p>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : null}
                    </React.Fragment>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {listQuery.data && listQuery.data.total > 15 ? (
        <div className="flex justify-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            isDisabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            isDisabled={page * 15 >= listQuery.data.total}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      ) : null}
    </div>
  );
}
