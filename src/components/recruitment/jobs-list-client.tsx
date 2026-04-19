"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { format } from "date-fns";
import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Download,
  Link as LinkIcon,
  MoreHorizontal,
  Plus,
} from "lucide-react";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@/server/routers/_root";
import type { JobStatus } from "@prisma/client";
import { useDebounce } from "@/hooks/use-debounce";
import {
  useCloseJob,
  useDeleteJob,
  useJobsList,
} from "@/hooks/useJobs";
import { useDepartments } from "@/hooks/useDepartments";
import { employmentTypeLabel } from "@/lib/employee-format";
import {
  jobStatusBadgeStatus,
  jobStatusLabel,
} from "@/lib/recruitment-format";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc/react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { PageHeader } from "@/components/layout/PageHeader";
import { SearchInput } from "@/components/layout/search-input";
import { FilterDropdown } from "@/components/layout/filter-dropdown";
import { SelectItem } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";

const PAGE_SIZE = 10;

type RouterOutputs = inferRouterOutputs<AppRouter>;
type JobRow = RouterOutputs["recruitment"]["listJobs"]["items"][number];

function csvEscape(v: string) {
  if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

function exportJobsCsv(rows: JobRow[]) {
  const headers = [
    "Title",
    "Department",
    "Location",
    "Employment type",
    "Status",
    "Applications",
    "Deadline",
  ];
  const lines = [
    headers.join(","),
    ...rows.map((r) =>
      [
        csvEscape(r.title),
        csvEscape(r.department.name),
        csvEscape(r.locationLabel ?? ""),
        csvEscape(employmentTypeLabel(r.employmentType)),
        csvEscape(jobStatusLabel(r.status)),
        String(r.applicationsCount),
        csvEscape(
          r.deadline ? format(r.deadline, "yyyy-MM-dd") : ""
        ),
      ].join(",")
    ),
  ];
  const blob = new Blob([lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `jobs-${format(new Date(), "yyyy-MM-dd")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  toast.success("Export started");
}

export function JobsListClient() {
  const router = useRouter();
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "admin";
  const utils = trpc.useUtils();

  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [status, setStatus] = React.useState<string>("all");
  const [departmentId, setDepartmentId] = React.useState<string>("all");
  const [page, setPage] = React.useState(1);
  const [deleteId, setDeleteId] = React.useState<string | null>(null);

  const { data: departments } = useDepartments();

  React.useEffect(() => {
    setPage(1);
  }, [debouncedSearch, status, departmentId]);

  const filters = React.useMemo(
    () => ({
      search: debouncedSearch.trim() || undefined,
      status: status === "all" ? undefined : (status as JobStatus),
      departmentId: departmentId === "all" ? undefined : departmentId,
      page,
      pageSize: PAGE_SIZE,
    }),
    [debouncedSearch, status, departmentId, page]
  );

  const { data, isLoading } = useJobsList(filters);
  const rows = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);

  const closeJob = useCloseJob();
  const deleteJob = useDeleteJob();

  const columns = React.useMemo<ColumnDef<JobRow>[]>(
    () => [
      {
        accessorKey: "title",
        header: "Job title",
        meta: { thClassName: "min-w-[200px]", tdClassName: "min-w-[200px]" },
        cell: ({ row }) => (
          <Link
            href={`/recruitment/jobs/${row.original.id}/edit`}
            className="font-medium text-[#2E7D32] hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {row.original.title}
          </Link>
        ),
      },
      {
        accessorKey: "department",
        header: "Department",
        meta: { thClassName: "w-[140px]", tdClassName: "w-[140px]" },
        cell: ({ row }) => row.original.department.name,
      },
      {
        accessorKey: "locationLabel",
        header: "Location",
        meta: { thClassName: "w-[120px]", tdClassName: "w-[120px]" },
      },
      {
        accessorKey: "employmentType",
        header: "Employment type",
        meta: { thClassName: "w-[130px]", tdClassName: "w-[130px]" },
        cell: ({ row }) => (
          <Badge variant="outline" className="font-normal">
            {employmentTypeLabel(row.original.employmentType)}
          </Badge>
        ),
      },
      {
        accessorKey: "applicationsCount",
        header: "Applications",
        meta: { thClassName: "w-[110px]", tdClassName: "w-[110px]" },
        cell: ({ row }) => {
          const n = row.original.applicationsCount;
          return (
            <Badge
              variant="secondary"
              className={cn(
                "tabular-nums border px-2.5 py-0.5 font-normal",
                n === 0
                  ? "border-gray-200 bg-gray-100 text-gray-700"
                  : "border-[#A5D6A7] bg-[#E8F5E9] text-[#2E7D32]"
              )}
            >
              {n}
            </Badge>
          );
        },
      },
      {
        accessorKey: "deadline",
        header: "Deadline",
        meta: { thClassName: "w-[120px]", tdClassName: "w-[120px]" },
        cell: ({ row }) =>
          row.original.deadline ? (
            <span className="whitespace-nowrap text-sm text-[#374151]">
              {format(row.original.deadline, "MMM d, yyyy")}
            </span>
          ) : (
            <span className="text-sm text-[#6B7280]">—</span>
          ),
      },
      {
        accessorKey: "status",
        header: "Status",
        meta: { thClassName: "w-[100px]", tdClassName: "w-[100px]" },
        cell: ({ row }) => {
          const st = row.original.status;
          if (st === "PUBLISHED") {
            return (
              <span className="inline-flex items-center rounded-full border border-green-200 bg-green-50 px-2.5 py-0.5 text-xs font-medium text-green-700">
                {jobStatusLabel(st)}
              </span>
            );
          }
          return (
            <Badge status={jobStatusBadgeStatus(st)}>
              {jobStatusLabel(st)}
            </Badge>
          );
        },
      },
      {
        id: "actions",
        header: "",
        meta: { thClassName: "w-[48px]", tdClassName: "w-[48px]" },
        cell: ({ row }) => {
          const j = row.original;
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-md hover:bg-gray-100"
                  aria-label="Actions"
                >
                  <MoreHorizontal className="size-4" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <Link href={`/recruitment/jobs/${j.id}/edit`}>Edit</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href={`/recruitment/pipeline?jobId=${j.id}`}>
                    View applications
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="cursor-pointer"
                  onClick={() => {
                    const url = `${window.location.origin}/apply/${j.id}`;
                    void navigator.clipboard.writeText(url);
                    toast.success("Apply link copied to clipboard");
                  }}
                >
                  <LinkIcon className="mr-2 h-4 w-4" aria-hidden />
                  Copy apply link
                </DropdownMenuItem>
                {isAdmin ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      disabled={j.status === "CLOSED"}
                      onClick={() => {
                        closeJob.mutate(
                          { id: j.id },
                          {
                            onSuccess: () => {
                              toast.success("Job closed");
                              void utils.recruitment.listJobs.invalidate();
                            },
                            onError: (e) =>
                              toast.error(e.message ?? "Could not close"),
                          }
                        );
                      }}
                    >
                      Close job
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onClick={() => setDeleteId(j.id)}
                    >
                      Delete
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
    ],
    [closeJob, isAdmin, utils.recruitment.listJobs]
  );

  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const showEmpty = !isLoading && total === 0;
  const filtersActive =
    debouncedSearch.trim() !== "" || status !== "all" || departmentId !== "all";

  return (
    <div className="w-full min-w-0 space-y-6">
      <PageHeader
        title="Job listings"
        description="Manage open roles and hiring funnels."
        actions={
          isAdmin ? (
            <button
              type="button"
              className="flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-green-600 px-4 text-sm font-medium text-white hover:bg-green-700"
              onClick={() => router.push("/recruitment/jobs/new")}
            >
              <Plus size={16} className="shrink-0" aria-hidden />
              Create job
            </button>
          ) : undefined
        }
      />
      <PageToolbar
        actions={
          <button
            type="button"
            className="flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-gray-200 px-3 text-sm hover:bg-gray-50 disabled:pointer-events-none disabled:opacity-50"
            onClick={() => exportJobsCsv(rows)}
            disabled={!rows.length}
          >
            <Download size={16} className="shrink-0" aria-hidden />
            Export CSV
          </button>
        }
      >
        <SearchInput
          placeholder="Search title or location…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search jobs"
        />
        <FilterDropdown
          value={status}
          onValueChange={setStatus}
          placeholder="Status"
          aria-label="Status filter"
        >
          <SelectItem value="all">All statuses</SelectItem>
          <SelectItem value="DRAFT">Draft</SelectItem>
          <SelectItem value="PUBLISHED">Published</SelectItem>
          <SelectItem value="CLOSED">Closed</SelectItem>
        </FilterDropdown>
        <FilterDropdown
          value={departmentId}
          onValueChange={setDepartmentId}
          placeholder="Department"
          aria-label="Department filter"
        >
          <SelectItem value="all">All departments</SelectItem>
          {(departments ?? []).map((d) => (
            <SelectItem key={d.id} value={d.id}>
              {d.name}
            </SelectItem>
          ))}
        </FilterDropdown>
      </PageToolbar>

      {showEmpty && !filtersActive ? (
        <EmptyState
          icon={Briefcase}
          title="No job listings yet"
          description={
            isAdmin
              ? "Create your first job to start collecting applications and running your pipeline."
              : "There are no job postings yet. Ask an administrator to create one."
          }
          actionLabel={isAdmin ? "Create your first job" : undefined}
          onAction={
            isAdmin ? () => router.push("/recruitment/jobs/new") : undefined
          }
        />
      ) : (
        <>
          <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-sm">
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((hg) => (
                  <TableRow key={hg.id} className="hover:bg-transparent">
                    {hg.headers.map((header) => (
                      <TableHead
                        key={header.id}
                        className={cn(
                          "whitespace-nowrap text-[12px] font-medium uppercase tracking-wide text-[#6B7280]",
                          (
                            header.column.columnDef.meta as
                              | { thClassName?: string }
                              | undefined
                          )?.thClassName
                        )}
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
                    <TableRow key={i}>
                      {columns.map((_, j) => (
                        <TableCell key={j} className="py-3">
                          <div className="h-4 animate-pulse rounded bg-[#F8FAFC]" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : showEmpty ? (
                  <TableRow>
                    <TableCell
                      colSpan={columns.length}
                      className="py-12 text-center"
                    >
                      <p className="text-sm text-[#6B7280]">
                        No jobs match your filters.
                      </p>
                    </TableCell>
                  </TableRow>
                ) : (
                  table.getRowModel().rows.map((row) => (
                    <TableRow
                      key={row.id}
                      className="cursor-pointer hover:bg-[#E8F5E9]/40"
                      onClick={() =>
                        router.push(
                          `/recruitment/jobs/${row.original.id}/edit`
                        )
                      }
                    >
                      {row.getVisibleCells().map((cell) => (
                        <TableCell
                          key={cell.id}
                          className={cn(
                            "py-3",
                            (
                              cell.column.columnDef.meta as
                                | { tdClassName?: string }
                                | undefined
                            )?.tdClassName
                          )}
                          onClick={(e) => {
                            if (cell.column.id === "actions") {
                              e.stopPropagation();
                            }
                          }}
                        >
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext()
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {!showEmpty && !isLoading ? (
            <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
              <p className="text-sm text-gray-500">
                Showing{" "}
                <span className="font-medium text-[#111827]">
                  {from}–{to}
                </span>{" "}
                of <span className="font-medium text-[#111827]">{total}</span>
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-8 px-3 text-sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="mr-1 size-4 shrink-0" aria-hidden />
                  Previous
                </Button>
                <span className="text-sm text-[#6B7280]">
                  Page {page} of {totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  className="h-8 px-3 text-sm"
                  disabled={page >= totalPages}
                  onClick={() =>
                    setPage((p) => Math.min(totalPages, p + 1))
                  }
                >
                  Next
                  <ChevronRight className="ml-1 size-4 shrink-0" aria-hidden />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}

      <Dialog open={Boolean(deleteId)} onOpenChange={() => setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete job?</DialogTitle>
            <DialogDescription>
              This removes the posting and all linked applications. This cannot
              be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteJob.isPending}
              onClick={() => {
                if (!deleteId) return;
                deleteJob.mutate(
                  { id: deleteId },
                  {
                    onSuccess: () => {
                      toast.success("Job deleted");
                      setDeleteId(null);
                      void utils.recruitment.listJobs.invalidate();
                      void utils.recruitment.jobsForPipeline.invalidate();
                    },
                    onError: (e) =>
                      toast.error(e.message ?? "Could not delete"),
                  }
                );
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
