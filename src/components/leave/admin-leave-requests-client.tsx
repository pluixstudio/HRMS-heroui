"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type RowSelectionState,
} from "@tanstack/react-table";
import { format, formatDistanceToNow } from "date-fns";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@/server/routers/_root";
import type { LeaveRequestStatus } from "@prisma/client";
import {
  CalendarOff,
  Check,
  Download,
  Eye,
  MoreHorizontal,
  X,
} from "lucide-react";
import { useDebounce } from "@/hooks/use-debounce";
import { useLeaveRequests } from "@/hooks/useLeave";
import { useDepartments } from "@/hooks/useDepartments";
import { useLeaveTypes } from "@/hooks/useLeaveTypes";
import { trpc } from "@/lib/trpc/react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { SearchInput } from "@/components/layout/search-input";
import { FilterDropdown } from "@/components/layout/filter-dropdown";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { SelectItem } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type RouterOutputs = inferRouterOutputs<AppRouter>;
type Row = RouterOutputs["leave"]["listLeaveRequests"]["items"][number];

const STATUSES: { value: LeaveRequestStatus; label: string }[] = [
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "CANCELLED", label: "Cancelled" },
];

function statusBadgeClass(s: LeaveRequestStatus) {
  switch (s) {
    case "PENDING":
      return "border-transparent bg-[#FEF3C7] text-[#92400E]";
    case "APPROVED":
      return "border-transparent bg-[#D1FAE5] text-[#065F46]";
    case "REJECTED":
      return "border-transparent bg-[#FEE2E2] text-[#991B1B]";
    case "CANCELLED":
    default:
      return "border-transparent bg-[#F3F4F6] text-[#6B7280]";
  }
}

function formatDays(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function csvEscape(v: string) {
  if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

function exportLeaveRequestsCsv(rows: Row[]) {
  const headers = [
    "Employee",
    "Department",
    "Leave type",
    "Start",
    "End",
    "Working days",
    "Status",
    "Submitted",
  ];
  const lines = [
    headers.join(","),
    ...rows.map((r) =>
      [
        csvEscape(
          `${r.employee.firstName} ${r.employee.lastName}`
        ),
        csvEscape(r.employee.department.name),
        csvEscape(r.leaveType.name),
        csvEscape(format(r.startDate, "yyyy-MM-dd")),
        csvEscape(format(r.endDate, "yyyy-MM-dd")),
        csvEscape(formatDays(Number(r.workingDays))),
        csvEscape(r.status),
        csvEscape(format(r.createdAt, "yyyy-MM-dd HH:mm")),
      ].join(",")
    ),
  ];
  const blob = new Blob([lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `leave-requests-${format(new Date(), "yyyy-MM-dd")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  toast.success("Export started");
}

export function AdminLeaveRequestsClient() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const statusParam = searchParams.get("status") as LeaveRequestStatus | null;
  const departmentId = searchParams.get("departmentId") ?? "";
  const leaveTypeIdParam = searchParams.get("leaveTypeId") ?? "";
  const dateFromStr = searchParams.get("from") ?? "";
  const dateToStr = searchParams.get("to") ?? "";
  const qParam = searchParams.get("q") ?? "";

  const [searchInput, setSearchInput] = React.useState(qParam);
  const debouncedQ = useDebounce(searchInput, 300);

  React.useEffect(() => {
    setSearchInput(qParam);
  }, [qParam]);

  const setParams = React.useCallback(
    (updates: Record<string, string | null>) => {
      const p = new URLSearchParams(searchParams.toString());
      for (const [k, v] of Object.entries(updates)) {
        if (v == null || v === "") p.delete(k);
        else p.set(k, v);
      }
      p.set("page", "1");
      router.push(`${pathname}?${p.toString()}`);
    },
    [pathname, router, searchParams]
  );

  React.useEffect(() => {
    if (debouncedQ === qParam) return;
    const p = new URLSearchParams(searchParams.toString());
    if (debouncedQ) p.set("q", debouncedQ);
    else p.delete("q");
    p.set("page", "1");
    router.replace(`${pathname}?${p.toString()}`);
  }, [debouncedQ, pathname, qParam, router, searchParams]);

  const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
  const pageSize = 20;

  const dateFrom = dateFromStr
    ? new Date(`${dateFromStr}T12:00:00`)
    : undefined;
  const dateTo = dateToStr ? new Date(`${dateToStr}T12:00:00`) : undefined;

  const { data, isLoading } = useLeaveRequests({
    status: statusParam ?? undefined,
    dateFrom,
    dateTo,
    departmentId: departmentId || undefined,
    leaveTypeId: leaveTypeIdParam || undefined,
    employeeSearch: qParam || undefined,
    page,
    pageSize,
  });

  const utils = trpc.useUtils();
  const approve = trpc.leave.approveLeaveRequest.useMutation({
    onSuccess: () => {
      toast.success("Leave approved");
      void utils.leave.listLeaveRequests.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });
  const reject = trpc.leave.rejectLeaveRequest.useMutation({
    onSuccess: () => {
      toast.success("Leave rejected");
      void utils.leave.listLeaveRequests.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });
  const bulkApprove = trpc.leave.bulkApproveLeaveRequests.useMutation({
    onSuccess: (r) => {
      toast.success(`Approved ${r.updated} request(s)`);
      void utils.leave.listLeaveRequests.invalidate();
      setRowSelection({});
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });
  const bulkReject = trpc.leave.bulkRejectLeaveRequests.useMutation({
    onSuccess: (r) => {
      toast.success(`Rejected ${r.updated} request(s)`);
      void utils.leave.listLeaveRequests.invalidate();
      setRowSelection({});
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const { data: departments } = useDepartments();
  const { data: leaveTypes } = useLeaveTypes();

  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});
  const [actionRow, setActionRow] = React.useState<Row | null>(null);
  const [actionKind, setActionKind] = React.useState<"approve" | "reject" | null>(
    null
  );
  const [bulkOpen, setBulkOpen] = React.useState(false);
  const [bulkRejectOpen, setBulkRejectOpen] = React.useState(false);
  const [detailsId, setDetailsId] = React.useState<string | null>(null);
  const [comment, setComment] = React.useState("");
  const [bulkComment, setBulkComment] = React.useState("");
  const [bulkRejectComment, setBulkRejectComment] = React.useState("");

  const { data: details } = trpc.leave.getLeaveRequestById.useQuery(
    { id: detailsId! },
    { enabled: Boolean(detailsId) }
  );

  const filtersActive = Boolean(
    statusParam ||
      departmentId ||
      leaveTypeIdParam ||
      dateFromStr ||
      dateToStr ||
      qParam.trim()
  );

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const fromIdx = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const toIdx = Math.min(page * pageSize, total);

  const columns = React.useMemo<ColumnDef<Row>[]>(
    () => [
      {
        id: "select",
        size: 48,
        header: ({ table }) => (
          <Checkbox
            checked={
              table.getIsAllPageRowsSelected()
                ? true
                : table.getIsSomePageRowsSelected()
                  ? "indeterminate"
                  : false
            }
            onCheckedChange={(v) => table.toggleAllPageRowsSelected(!!v)}
            aria-label="Select all"
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(v) => row.toggleSelected(!!v)}
            onClick={(e) => e.stopPropagation()}
            disabled={row.original.status !== "PENDING"}
            aria-label={`Select row ${row.id}`}
          />
        ),
        enableSorting: false,
      },
      {
        accessorKey: "employee",
        header: "Employee",
        cell: ({ row }) => {
          const e = row.original.employee;
          const label = `${e.firstName} ${e.lastName}`;
          return (
            <div className="flex min-w-[200px] items-center gap-3">
              <Avatar className="size-8">
                <AvatarImage src={e.avatarUrl ?? undefined} alt="" />
                <AvatarFallback className="text-xs">
                  {e.firstName[0]}
                  {e.lastName[0]}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <Link
                  href={`/people/employees/${e.id}`}
                  className="truncate font-medium text-primary hover:underline"
                  onClick={(ev) => ev.stopPropagation()}
                >
                  {label}
                </Link>
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "leaveType",
        header: "Leave type",
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <div
              className="h-2 w-2 shrink-0 rounded-full"
              style={{
                backgroundColor: row.original.leaveType.colorHex,
              }}
              aria-hidden
            />
            <span className="text-sm font-medium">
              {row.original.leaveType.name}
            </span>
          </div>
        ),
      },
      {
        id: "startDate",
        header: "Start",
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-sm">
            {format(row.original.startDate, "d MMM yyyy")}
          </span>
        ),
      },
      {
        id: "endDate",
        header: "End",
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-sm">
            {format(row.original.endDate, "d MMM yyyy")}
          </span>
        ),
      },
      {
        accessorKey: "workingDays",
        header: "Working days",
        cell: ({ row }) => (
          <span className="text-sm">
            {formatDays(Number(row.original.workingDays))}
          </span>
        ),
      },
      {
        accessorKey: "createdAt",
        header: "Submitted",
        cell: ({ row }) => (
          <span
            className="whitespace-nowrap text-sm text-muted-foreground"
            title={format(row.original.createdAt, "PPpp")}
          >
            {formatDistanceToNow(row.original.createdAt, { addSuffix: true })}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <Badge
            className={cn("font-medium", statusBadgeClass(row.original.status))}
          >
            {row.original.status.charAt(0) +
              row.original.status.slice(1).toLowerCase()}
          </Badge>
        ),
      },
      {
        id: "actions",
        size: 160,
        header: "Actions",
        cell: ({ row }) => {
          const r = row.original;
          const pending = r.status === "PENDING";
          return (
            <div
              className="flex items-center justify-end gap-1"
              onClick={(e) => e.stopPropagation()}
            >
              {pending ? (
                <>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 rounded text-[#065F46] hover:bg-green-50"
                        aria-label="Approve"
                        onClick={() => {
                          setActionRow(r);
                          setActionKind("approve");
                          setComment("");
                        }}
                      >
                        <Check className="size-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Approve</TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 rounded text-[#991B1B] hover:bg-red-50"
                        aria-label="Reject"
                        onClick={() => {
                          setActionRow(r);
                          setActionKind("reject");
                          setComment("");
                        }}
                      >
                        <X className="size-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Reject</TooltipContent>
                  </Tooltip>
                </>
              ) : null}
              <DropdownMenu>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded hover:bg-gray-100"
                        aria-label="More options"
                      >
                        <MoreHorizontal className="size-4" aria-hidden />
                      </Button>
                    </DropdownMenuTrigger>
                  </TooltipTrigger>
                  <TooltipContent>More options</TooltipContent>
                </Tooltip>
                <DropdownMenuContent align="end">
                  {pending ? (
                    <>
                      <DropdownMenuItem
                        onClick={() => {
                          setActionRow(r);
                          setActionKind("approve");
                          setComment("");
                        }}
                      >
                        Approve…
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          setActionRow(r);
                          setActionKind("reject");
                          setComment("");
                        }}
                      >
                        Reject…
                      </DropdownMenuItem>
                    </>
                  ) : null}
                  <DropdownMenuItem
                    onClick={() => setDetailsId(r.id)}
                  >
                    <Eye className="mr-2 size-4" />
                    View details
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href={`/people/employees/${r.employee.id}`}>
                      View employee
                    </Link>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        },
        enableSorting: false,
      },
    ],
    []
  );

  const table = useReactTable({
    data: items,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getRowId: (r) => r.id,
    state: { rowSelection },
    onRowSelectionChange: setRowSelection,
    enableRowSelection: true,
  });

  const selectedPendingIds = React.useMemo(() => {
    const ids: string[] = [];
    for (const row of table.getSelectedRowModel().rows) {
      if (row.original.status === "PENDING") ids.push(row.original.id);
    }
    return ids;
  }, [rowSelection, table]);

  const selectedCount = selectedPendingIds.length;

  function submitAction() {
    if (!actionRow || !actionKind) return;
    if (actionKind === "approve") {
      approve.mutate({ id: actionRow.id, comment: comment || undefined });
    } else {
      reject.mutate({ id: actionRow.id, comment: comment || undefined });
    }
    setActionRow(null);
    setActionKind(null);
    setComment("");
  }

  function goPage(next: number) {
    const p = new URLSearchParams(searchParams.toString());
    p.set("page", String(next));
    router.push(`${pathname}?${p.toString()}`);
  }

  return (
    <TooltipProvider delayDuration={300}>
      <div className="space-y-6">
      <PageHeader
        title="Leave requests"
        description="Review and approve team leave."
        actions={
          <Button
            type="button"
            variant="outline"
            className="h-9 whitespace-nowrap px-3 text-sm"
            onClick={() => exportLeaveRequestsCsv(items)}
            disabled={!items.length}
          >
            <Download className="mr-2 size-4 shrink-0" aria-hidden />
            Export CSV
          </Button>
        }
      />
      <PageToolbar>
        <SearchInput
          id="leave-search"
          placeholder="Search employee…"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          aria-label="Search employees"
        />
        <FilterDropdown
          value={statusParam ?? "all"}
          onValueChange={(v) => setParams({ status: v === "all" ? null : v })}
          placeholder="All statuses"
          aria-label="Status"
        >
          <SelectItem value="all">All statuses</SelectItem>
          {STATUSES.map((s) => (
            <SelectItem key={s.value} value={s.value}>
              {s.label}
            </SelectItem>
          ))}
        </FilterDropdown>
        <FilterDropdown
          value={departmentId || "all"}
          onValueChange={(v) =>
            setParams({ departmentId: v === "all" ? null : v })
          }
          placeholder="All departments"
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
          value={leaveTypeIdParam || "all"}
          onValueChange={(v) =>
            setParams({ leaveTypeId: v === "all" ? null : v })
          }
          placeholder="All types"
          aria-label="Leave type"
        >
          <SelectItem value="all">All types</SelectItem>
          {(leaveTypes ?? []).map((t) => (
            <SelectItem key={t.id} value={t.id}>
              {t.name}
            </SelectItem>
          ))}
        </FilterDropdown>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <DatePicker
            id="leave-from"
            placeholder="From date"
            value={
              dateFromStr
                ? new Date(`${dateFromStr}T12:00:00`)
                : undefined
            }
            onChange={(d) =>
              setParams({
                from: d ? format(d, "yyyy-MM-dd") : null,
              })
            }
            className="h-9 w-[168px] border-gray-200 bg-white text-sm text-gray-500"
          />
          <DatePicker
            id="leave-to"
            placeholder="To date"
            value={
              dateToStr ? new Date(`${dateToStr}T12:00:00`) : undefined
            }
            onChange={(d) =>
              setParams({
                to: d ? format(d, "yyyy-MM-dd") : null,
              })
            }
            className="h-9 w-[168px] border-gray-200 bg-white text-sm text-gray-500"
          />
        </div>
      </PageToolbar>

      <div className="relative overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="max-h-[min(70vh,640px)] overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-card shadow-[0_1px_0_0_hsl(var(--border))]">
              {table.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id} className="hover:bg-transparent">
                  {hg.headers.map((header) => (
                    <TableHead
                      key={header.id}
                      className={cn(
                        "whitespace-nowrap text-xs font-medium uppercase tracking-wide text-muted-foreground",
                        header.column.getCanSort() &&
                          "cursor-pointer select-none"
                      )}
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i} className="h-12">
                    {columns.map((_, j) => (
                      <TableCell key={j} className="py-3">
                        <Skeleton
                          className={cn(
                            "h-4 w-full max-w-[120px]",
                            j === 0 && "w-4 max-w-[1rem]"
                          )}
                        />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : items.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    data-state={row.getIsSelected() && "selected"}
                    className={cn(
                      "h-12 transition-colors hover:bg-[#DBEAFE]/50 data-[state=selected]:bg-muted",
                      row.original.status === "PENDING" &&
                        "border-l-2 border-l-amber-400"
                    )}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id} className="py-3">
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={columns.length} className="h-40 p-0">
                    <EmptyState
                      icon={CalendarOff}
                      title="No leave requests"
                      description={
                        filtersActive
                          ? "No requests match these filters. Try clearing a filter or widening the date range."
                          : "There are no leave requests to show yet."
                      }
                    />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Showing {fromIdx}–{toIdx} of {total} requests
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => goPage(page - 1)}
          >
            Previous
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page * pageSize >= total}
            onClick={() => goPage(page + 1)}
          >
            Next
          </Button>
        </div>
      </div>

      {selectedCount > 0 ? (
        <div
          className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-4 rounded-xl border border-border bg-card px-5 py-3 shadow-lg"
          role="toolbar"
          aria-label="Bulk actions"
        >
          <span className="text-sm font-medium">
            {selectedCount} selected
          </span>
                  <Button
                    type="button"
                    size="sm"
                    className="bg-[#065F46] text-white hover:bg-[#065F46]/90"
                    onClick={() => {
                      setBulkComment("");
                      setBulkOpen(true);
                    }}
                  >
                    Approve all
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={() => {
                      setBulkRejectComment("");
                      setBulkRejectOpen(true);
                    }}
                  >
                    Reject all
                  </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setRowSelection({})}
          >
            Clear
          </Button>
        </div>
      ) : null}

      <Dialog
        open={!!actionRow && !!actionKind}
        onOpenChange={(o) => {
          if (!o) {
            setActionRow(null);
            setActionKind(null);
            setComment("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {actionKind === "approve" ? "Approve" : "Reject"} leave request
            </DialogTitle>
          </DialogHeader>
          {actionRow ? (
            <p className="text-sm text-muted-foreground">
              {actionRow.employee.firstName} {actionRow.employee.lastName} ·{" "}
              {actionRow.leaveType.name}
            </p>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="leave-comment">Comment (optional)</Label>
            <Textarea
              id="leave-comment"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              placeholder="Note to employee…"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setActionRow(null);
                setActionKind(null);
                setComment("");
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={actionKind === "reject" ? "destructive" : "default"}
              disabled={approve.isPending || reject.isPending}
              onClick={submitAction}
            >
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve all selected</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Approve {selectedCount} pending request(s).
          </p>
          <div className="space-y-2">
            <Label htmlFor="bulk-comment">Comment (optional)</Label>
            <Textarea
              id="bulk-comment"
              value={bulkComment}
              onChange={(e) => setBulkComment(e.target.value)}
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setBulkOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={bulkApprove.isPending}
              onClick={() => {
                bulkApprove.mutate(
                  { ids: selectedPendingIds, comment: bulkComment || undefined },
                  {
                    onSuccess: () => {
                      setBulkOpen(false);
                      setBulkComment("");
                    },
                  }
                );
              }}
            >
              Confirm approve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={bulkRejectOpen} onOpenChange={setBulkRejectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject all selected</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Reject {selectedCount} pending request(s).
          </p>
          <div className="space-y-2">
            <Label htmlFor="bulk-reject-comment">Comment (optional)</Label>
            <Textarea
              id="bulk-reject-comment"
              value={bulkRejectComment}
              onChange={(e) => setBulkRejectComment(e.target.value)}
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setBulkRejectOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={bulkReject.isPending}
              onClick={() => {
                bulkReject.mutate(
                  {
                    ids: selectedPendingIds,
                    comment: bulkRejectComment || undefined,
                  },
                  {
                    onSuccess: () => {
                      setBulkRejectOpen(false);
                      setBulkRejectComment("");
                    },
                  }
                );
              }}
            >
              Confirm reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(detailsId)}
        onOpenChange={(o) => !o && setDetailsId(null)}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Leave request details</DialogTitle>
          </DialogHeader>
          {details ? (
            <div className="space-y-3 text-sm">
              <p>
                <span className="text-muted-foreground">Employee:</span>{" "}
                <span className="font-medium">
                  {details.employee.firstName} {details.employee.lastName}
                </span>
              </p>
              <p>
                <span className="text-muted-foreground">Department:</span>{" "}
                {details.employee.department.name}
              </p>
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">Type:</span>
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: details.leaveType.colorHex }}
                />
                <span className="font-medium">{details.leaveType.name}</span>
              </div>
              <p>
                <span className="text-muted-foreground">Dates:</span>{" "}
                {format(details.startDate, "d MMM yyyy")} –{" "}
                {format(details.endDate, "d MMM yyyy")}
              </p>
              <p>
                <span className="text-muted-foreground">Working days:</span>{" "}
                {Number(details.workingDays)}
              </p>
              <p>
                <span className="text-muted-foreground">Status:</span>{" "}
                {details.status}
              </p>
              {details.reason ? (
                <p>
                  <span className="text-muted-foreground">Reason:</span>{" "}
                  {details.reason}
                </p>
              ) : null}
              {details.approverLabel ? (
                <p>
                  <span className="text-muted-foreground">Approver:</span>{" "}
                  {details.approverLabel}
                </p>
              ) : null}
              {details.approverNote ? (
                <p>
                  <span className="text-muted-foreground">Approver note:</span>{" "}
                  {details.approverNote}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Loading…</p>
          )}
        </DialogContent>
      </Dialog>
      </div>
    </TooltipProvider>
  );
}
