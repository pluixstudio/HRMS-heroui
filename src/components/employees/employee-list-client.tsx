"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  Download,
  LayoutGrid,
  MoreHorizontal,
  Plus,
  Table2,
  Users,
} from "lucide-react";
import { format } from "date-fns";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@/server/routers/_root";

type RouterOutputs = inferRouterOutputs<AppRouter>;
import type { EmploymentType, EmployeeStatus } from "@prisma/client";
import { useSession } from "next-auth/react";
import { useDebounce } from "@/hooks/use-debounce";
import { useEmployees } from "@/hooks/useEmployees";
import { useDepartments } from "@/hooks/useDepartments";
import {
  useDeactivateEmployee,
  useTerminateEmployee,
} from "@/hooks/useDeactivateEmployee";
import { cn } from "@/lib/utils";
import {
  employmentTypeLabel,
  employeeStatusBadgeStatus,
  employeeStatusLabel,
} from "@/lib/employee-format";
import { avatarFallbackClassName } from "@/lib/avatar-fallback";
import { Button } from "@/components/ui/button";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { PageHeader } from "@/components/layout/PageHeader";
import { SearchInput } from "@/components/layout/search-input";
import { FilterDropdown } from "@/components/layout/filter-dropdown";
import { Badge } from "@/components/ui/badge";
import { SelectItem } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";

type Row = RouterOutputs["employees"]["list"]["items"][number];

const EMP_TYPES: { value: EmploymentType; label: string }[] = [
  { value: "FULL_TIME", label: "Full-time" },
  { value: "PART_TIME", label: "Part-time" },
  { value: "CONTRACTOR", label: "Contractor" },
  { value: "INTERN", label: "Intern" },
];

const STATUSES: { value: EmployeeStatus; label: string }[] = [
  { value: "ACTIVE", label: "Active" },
  { value: "INACTIVE", label: "Inactive" },
  { value: "ON_LEAVE", label: "On Leave" },
  { value: "TERMINATED", label: "Terminated" },
];

const SKELETON_ROWS = 6;

function exportCsv(rows: Row[]) {
  const headers = [
    "Employee Code",
    "First Name",
    "Last Name",
    "Email",
    "Job Title",
    "Department",
    "Manager",
    "Type",
    "Start Date",
    "Status",
  ];
  const lines = [headers.join(",")];
  for (const r of rows) {
    const mgr = r.manager
      ? `${r.manager.firstName} ${r.manager.lastName}`
      : "";
    lines.push(
      [
        r.employeeCode,
        r.firstName,
        r.lastName,
        r.email,
        r.jobTitle,
        r.department.name,
        mgr,
        employmentTypeLabel(r.employmentType),
        format(r.startDate, "yyyy-MM-dd"),
        employeeStatusLabel(r.status),
      ]
        .map((c) => `"${String(c).replace(/"/g, '""')}"`)
        .join(",")
    );
  }
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `employees-${format(new Date(), "yyyyMMdd-HHmm")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  toast.success("Export started");
}

export function EmployeeListClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "admin";

  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [departmentId, setDepartmentId] = React.useState<string>("all");
  const [employmentType, setEmploymentType] = React.useState<string>("all");
  const [status, setStatus] = React.useState<string>("all");
  const [view, setView] = React.useState<"table" | "cards">("table");
  const [page, setPage] = React.useState(1);
  const pageSize = 20;

  const { data: deptData } = useDepartments();
  const deactivate = useDeactivateEmployee();
  const terminate = useTerminateEmployee();

  React.useEffect(() => {
    const d = searchParams.get("department");
    if (d && /^[0-9a-f-]{36}$/i.test(d)) {
      setDepartmentId(d);
    }
  }, [searchParams]);

  const filters = React.useMemo(
    () => ({
      search: debouncedSearch.trim() || undefined,
      departmentId:
        departmentId === "all" ? undefined : departmentId,
      employmentType:
        employmentType === "all"
          ? undefined
          : (employmentType as EmploymentType),
      status: status === "all" ? undefined : (status as EmployeeStatus),
      page,
      pageSize,
    }),
    [debouncedSearch, departmentId, employmentType, status, page, pageSize]
  );

  const { data, isLoading, isFetching } = useEmployees(filters);

  const activeFilterCount = [
    departmentId !== "all",
    employmentType !== "all",
    status !== "all",
  ].filter(Boolean).length;

  function clearFilters() {
    setDepartmentId("all");
    setEmploymentType("all");
    setStatus("all");
    setPage(1);
  }

  const columns = React.useMemo<ColumnDef<Row>[]>(
    () => [
      {
        id: "select",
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
            aria-label={`Select ${row.original.firstName}`}
          />
        ),
        size: 40,
        enableSorting: false,
        meta: { thClassName: "w-10", tdClassName: "w-10" },
      },
      {
        accessorKey: "name",
        header: "Employee",
        cell: ({ row }) => {
          const r = row.original;
          const initials = `${r.firstName[0] ?? ""}${r.lastName[0] ?? ""}`.toUpperCase();
          const seed = `${r.firstName}\0${r.lastName}`.toLowerCase();
          return (
            <Link
              href={`/people/employees/${r.id}`}
              className="flex items-center gap-3 pl-2 font-medium text-[#2E7D32] hover:underline"
              onClick={(e) => e.stopPropagation()}
            >
              <Avatar className="h-9 w-9 border border-border">
                {r.avatarUrl ? (
                  <AvatarImage src={r.avatarUrl} alt="" />
                ) : null}
                <AvatarFallback
                  className={cn("text-xs", avatarFallbackClassName(seed))}
                >
                  {initials}
                </AvatarFallback>
              </Avatar>
              <span>
                {r.firstName} {r.lastName}
              </span>
            </Link>
          );
        },
        size: 220,
      },
      { accessorKey: "jobTitle", header: "Job title", size: 180 },
      {
        accessorKey: "department",
        header: "Department",
        cell: ({ row }) => row.original.department.name,
        size: 140,
      },
      {
        id: "manager",
        header: "Manager",
        cell: ({ row }) => {
          const m = row.original.manager;
          return m ? (
            `${m.firstName} ${m.lastName}`
          ) : (
            <span className="text-sm text-gray-300">–</span>
          );
        },
        size: 160,
      },
      {
        id: "type",
        header: "Type",
        cell: ({ row }) => (
          <span
            className="inline-flex items-center rounded-full border border-gray-200 bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700"
          >
            {employmentTypeLabel(row.original.employmentType)}
          </span>
        ),
        size: 100,
      },
      {
        accessorKey: "startDate",
        header: "Start date",
        cell: ({ row }) => format(row.original.startDate, "MMM d, yyyy"),
        size: 120,
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => (
          <Badge status={employeeStatusBadgeStatus(row.original.status)}>
            {employeeStatusLabel(row.original.status)}
          </Badge>
        ),
        size: 100,
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                isIconOnly
                className="h-8 w-8 rounded-md hover:bg-gray-100"
                aria-label="Actions"
                onClick={(e) => e.stopPropagation()}
              >
                <MoreHorizontal className="h-4 w-4" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild>
                <Link href={`/people/employees/${row.original.id}`}>
                  View profile
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/people/employees/${row.original.id}/edit`}>
                  Edit
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link
                  href={`/documents/generate?employeeId=${row.original.id}`}
                >
                  Generate document
                </Link>
              </DropdownMenuItem>
              {isAdmin ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={(e) => {
                      e.preventDefault();
                      deactivate.mutate(
                        { id: row.original.id },
                        {
                          onSuccess: () =>
                            toast.success("Employee deactivated"),
                          onError: (err) =>
                            toast.error(err.message ?? "Failed"),
                        }
                      );
                    }}
                  >
                    Deactivate
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={(e) => {
                      e.preventDefault();
                      terminate.mutate(
                        { id: row.original.id },
                        {
                          onSuccess: () =>
                            toast.success("Employee terminated"),
                          onError: (err) =>
                            toast.error(err.message ?? "Failed"),
                        }
                      );
                    }}
                  >
                    Terminate
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
        size: 48,
        enableSorting: false,
      },
    ],
    [deactivate, isAdmin, terminate]
  );

  const table = useReactTable({
    data: data?.items ?? [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getRowId: (r) => r.id,
    enableRowSelection: true,
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="All employees"
        description="Search, filter, and manage your workforce."
        actions={
          <Button
            type="button"
            variant="primary"
            className="h-9 whitespace-nowrap px-4 text-sm font-medium"
            onClick={() => router.push("/people/employees/new")}
          >
            <Plus size={16} className="mr-1.5 shrink-0" aria-hidden />
            Add employee
          </Button>
        }
      />
      <PageToolbar
        actions={
          <>
            {activeFilterCount > 0 ? (
              <Badge className="shrink-0 border-[#E8F5E9] bg-[#E8F5E9] text-[#2E7D32]">
                {activeFilterCount} filter{activeFilterCount > 1 ? "s" : ""}{" "}
                active
              </Badge>
            ) : null}
            {activeFilterCount > 0 ? (
              <Button
                variant="ghost"
                size="sm"
                className="shrink-0 whitespace-nowrap px-3"
                onClick={clearFilters}
              >
                Clear all
              </Button>
            ) : null}
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                className={cn(
                  "flex h-9 items-center gap-1.5 rounded-lg border border-gray-200 px-3 text-sm hover:bg-gray-50",
                  view === "table"
                    ? "border-gray-300 bg-white font-medium shadow-sm"
                    : "bg-transparent text-gray-500"
                )}
                onClick={() => setView("table")}
                aria-pressed={view === "table"}
              >
                <Table2 size={16} className="shrink-0" aria-hidden />
                Table
              </button>
              <button
                type="button"
                className={cn(
                  "flex h-9 items-center gap-1.5 rounded-lg border border-gray-200 px-3 text-sm hover:bg-gray-50",
                  view === "cards"
                    ? "border-gray-300 bg-white font-medium shadow-sm"
                    : "bg-transparent text-gray-500"
                )}
                onClick={() => setView("cards")}
                aria-pressed={view === "cards"}
              >
                <LayoutGrid size={16} className="shrink-0" aria-hidden />
                Cards
              </button>
            </div>
            <button
              type="button"
              className="flex h-9 shrink-0 items-center rounded-lg border border-gray-200 px-3 text-sm hover:bg-gray-50 disabled:pointer-events-none disabled:opacity-50"
              onClick={() => exportCsv(items)}
              disabled={!items.length}
            >
              <Download size={16} className="mr-1.5 shrink-0" aria-hidden />
              Export CSV
            </button>
          </>
        }
      >
        <SearchInput
          placeholder="Search by name, email, job title…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          aria-label="Search employees"
        />
        <FilterDropdown
          value={departmentId}
          onValueChange={(v) => {
            setDepartmentId(v);
            setPage(1);
          }}
          placeholder="Department"
          aria-label="Department"
        >
          <SelectItem value="all">All departments</SelectItem>
          {(deptData ?? []).map((d) => (
            <SelectItem key={d.id} value={d.id}>
              {d.name}
            </SelectItem>
          ))}
        </FilterDropdown>
        <FilterDropdown
          value={employmentType}
          onValueChange={(v) => {
            setEmploymentType(v);
            setPage(1);
          }}
          placeholder="Type"
          aria-label="Employment type"
        >
          <SelectItem value="all">All types</SelectItem>
          {EMP_TYPES.map((t) => (
            <SelectItem key={t.value} value={t.value}>
              {t.label}
            </SelectItem>
          ))}
        </FilterDropdown>
        <FilterDropdown
          value={status}
          onValueChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          placeholder="Status"
          aria-label="Status"
        >
          <SelectItem value="all">All statuses</SelectItem>
          {STATUSES.map((s) => (
            <SelectItem key={s.value} value={s.value}>
              {s.label}
            </SelectItem>
          ))}
        </FilterDropdown>
      </PageToolbar>

      {view === "table" ? (
        <div className="relative overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-sm">
          <div className="max-h-[min(70vh,560px)] overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-white shadow-[0_1px_0_0_hsl(var(--border))]">
                {table.getHeaderGroups().map((hg) => (
                  <TableRow key={hg.id} className="hover:bg-transparent">
                    {hg.headers.map((header) => (
                      <TableHead
                        key={header.id}
                        className={cn(
                          "whitespace-nowrap text-[12px] font-medium uppercase tracking-wide text-gray-500",
                          (
                            header.column.columnDef.meta as
                              | { thClassName?: string }
                              | undefined
                          )?.thClassName
                        )}
                        style={{ width: header.getSize() }}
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
                {isLoading || isFetching ? (
                  Array.from({ length: SKELETON_ROWS }).map((_, i) => (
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
                ) : items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={columns.length} className="border-0 p-0">
                      <EmptyState
                        className="w-full border-0 bg-transparent py-14 shadow-none"
                        icon={Users}
                        title="No employees found"
                        description="Try adjusting filters or add someone new to the directory."
                        action={
                          <Button
                            type="button"
                            variant="primary"
                            className="h-10 px-4"
                            onClick={() =>
                              router.push("/people/employees/new")
                            }
                          >
                            Add your first employee
                          </Button>
                        }
                      />
                    </TableCell>
                  </TableRow>
                ) : (
                  table.getRowModel().rows.map((row) => (
                    <TableRow
                      key={row.id}
                      className="h-12 cursor-pointer transition-colors hover:bg-[#E8F5E9]/50"
                      data-state={row.getIsSelected() && "selected"}
                      onClick={() =>
                        router.push(`/people/employees/${row.original.id}`)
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
        </div>
      ) : (
        <div>
          {isLoading || isFetching ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <Card key={i} className="overflow-hidden">
                  <CardContent className="p-5">
                    <Skeleton className="mx-auto h-16 w-16 rounded-full" />
                    <Skeleton className="mx-auto mt-3 h-5 w-3/4" />
                    <Skeleton className="mx-auto mt-2 h-4 w-1/2" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              className="w-full py-14"
              icon={Users}
              title="No employees found"
              description="Try adjusting filters or add someone new."
              action={
                <Button
                  type="button"
                  variant="primary"
                  className="h-10 px-4"
                  onClick={() => router.push("/people/employees/new")}
                >
                  Add your first employee
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {items.map((r) => {
                const initials =
                  `${r.firstName[0] ?? ""}${r.lastName[0] ?? ""}`.toUpperCase();
                const cardSeed = `${r.firstName}\0${r.lastName}`.toLowerCase();
                return (
                  <Card
                    key={r.id}
                    role="button"
                    tabIndex={0}
                    className="cursor-pointer transition-shadow hover:shadow-md"
                    onClick={() => router.push(`/people/employees/${r.id}`)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        router.push(`/people/employees/${r.id}`);
                      }
                    }}
                  >
                    <CardContent className="flex flex-col items-center p-5 text-center">
                      <Avatar className="h-16 w-16 border border-border">
                        {r.avatarUrl ? (
                          <AvatarImage src={r.avatarUrl} alt="" />
                        ) : null}
                        <AvatarFallback
                          className={cn("text-lg", avatarFallbackClassName(cardSeed))}
                        >
                          {initials}
                        </AvatarFallback>
                      </Avatar>
                      <h3 className="mt-3 font-medium text-[#111827]">
                        {r.firstName} {r.lastName}
                      </h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {r.jobTitle}
                      </p>
                      <Badge variant="outline" className="mt-2 font-normal">
                        {r.department.name}
                      </Badge>
                      <Badge
                        status={employeeStatusBadgeStatus(r.status)}
                        className="mt-2"
                      >
                        {employeeStatusLabel(r.status)}
                      </Badge>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {total > 0 ? (
        <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
          <p className="text-sm text-gray-500">
            Showing {from}–{to} of {total} employees
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="h-8 px-3 text-sm"
              isDisabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              className="h-8 px-3 text-sm"
              isDisabled={page >= (data?.totalPages ?? 1)}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
