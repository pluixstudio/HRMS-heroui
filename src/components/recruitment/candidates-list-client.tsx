"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format, formatDistanceToNow, startOfDay } from "date-fns";
import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Search,
  Star,
  User,
} from "lucide-react";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@/server/routers/_root";
import type { PipelineStage } from "@prisma/client";
import { useDebounce } from "@/hooks/use-debounce";
import { useCandidatesList } from "@/hooks/useCandidates";
import { useJobsList } from "@/hooks/useJobs";
import {
  pipelineStageBadgeStatus,
  pipelineStageLabel,
} from "@/lib/recruitment-format";
import { cn, formControlIconSvg } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { EmptyState } from "@/components/ui/empty-state";
import { DatePickerString } from "@/components/ui/date-picker";
import { PageHeader } from "@/components/layout/PageHeader";

const PAGE_SIZE = 15;

type RouterOutputs = inferRouterOutputs<AppRouter>;
type RowT = RouterOutputs["recruitment"]["listCandidates"]["items"][number];

export function CandidatesListClient() {
  const router = useRouter();
  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [stage, setStage] = React.useState<string>("all");
  const [jobId, setJobId] = React.useState<string>("all");
  const [page, setPage] = React.useState(1);
  const [dateFromStr, setDateFromStr] = React.useState("");
  const [dateToStr, setDateToStr] = React.useState("");

  const { data: jobsData } = useJobsList({ pageSize: 100, page: 1 });
  const jobOptions = jobsData?.items ?? [];

  React.useEffect(() => {
    setPage(1);
  }, [debouncedSearch, stage, jobId, dateFromStr, dateToStr]);

  const filters = React.useMemo(
    () => ({
      search: debouncedSearch.trim() || undefined,
      stage: stage === "all" ? undefined : (stage as PipelineStage),
      jobId: jobId === "all" ? undefined : jobId,
      dateFrom: dateFromStr
        ? startOfDay(new Date(`${dateFromStr}T12:00:00`))
        : undefined,
      dateTo: dateToStr
        ? new Date(`${dateToStr}T12:00:00`)
        : undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    [debouncedSearch, stage, jobId, dateFromStr, dateToStr, page]
  );

  const { data, isLoading } = useCandidatesList(filters);
  const rows = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);

  const columns = React.useMemo<ColumnDef<RowT>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Name",
        cell: ({ row }) => (
          <span className="font-medium text-[#111827]">
            {row.original.firstName} {row.original.lastName}
          </span>
        ),
      },
      {
        accessorKey: "email",
        header: "Email",
        cell: ({ row }) => (
          <span className="text-[#374151]">{row.original.email}</span>
        ),
      },
      {
        accessorKey: "jobTitle",
        header: "Applied role",
      },
      {
        accessorKey: "stage",
        header: "Stage",
        cell: ({ row }) => (
          <Badge status={pipelineStageBadgeStatus(row.original.stage)}>
            {pipelineStageLabel(row.original.stage)}
          </Badge>
        ),
      },
      {
        accessorKey: "appliedAt",
        header: "Applied",
        cell: ({ row }) => (
          <span
            className="whitespace-nowrap text-sm text-[#6B7280]"
            title={format(row.original.appliedAt, "PPpp")}
          >
            {formatDistanceToNow(row.original.appliedAt, { addSuffix: true })}
          </span>
        ),
      },
      {
        accessorKey: "rating",
        header: "Rating",
        cell: ({ row }) => (
          <div className="flex items-center gap-0.5 text-amber-500">
            {row.original.rating ? (
              Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className={cn(
                    "size-3.5",
                    i < row.original.rating! ? "fill-current" : "text-gray-200"
                  )}
                  aria-hidden
                />
              ))
            ) : (
              <span className="text-xs text-[#6B7280]">—</span>
            )}
          </div>
        ),
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                aria-label="Actions"
                onClick={(e) => e.stopPropagation()}
              >
                <MoreHorizontal className="size-4" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild>
                <Link href={`/recruitment/candidates/${row.original.candidateId}`}>
                  View profile
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    []
  );

  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="mx-auto max-w-screen-xl space-y-6">
      <PageHeader
        title="Candidates"
        description="All applicants across jobs."
      />

      <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <div className={cn("relative min-w-[200px] flex-1", formControlIconSvg)}>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#6B7280]"
              aria-hidden
            />
            <Input
              className="h-9 pl-9"
              placeholder="Search name or email…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search candidates"
            />
          </div>
          <Select value={stage} onValueChange={setStage}>
            <SelectTrigger
              className="h-9 w-[160px] shrink-0"
              aria-label="Stage filter"
            >
              <SelectValue placeholder="All stages" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All stages</SelectItem>
              <SelectItem value="APPLIED">Applied</SelectItem>
              <SelectItem value="SCREENING">Screening</SelectItem>
              <SelectItem value="INTERVIEW">Interview</SelectItem>
              <SelectItem value="OFFER">Offer</SelectItem>
              <SelectItem value="HIRED">Hired</SelectItem>
              <SelectItem value="REJECTED">Rejected</SelectItem>
            </SelectContent>
          </Select>
          <Select value={jobId} onValueChange={setJobId}>
            <SelectTrigger
              className="h-9 w-[200px] shrink-0"
              aria-label="Job filter"
            >
              <SelectValue placeholder="All jobs" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All jobs</SelectItem>
              {jobOptions.map((j) => (
                <SelectItem key={j.id} value={j.id}>
                  {j.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <p className="mb-2 text-xs text-gray-500">Filter by date</p>
          <div className="flex flex-wrap items-center gap-2">
            <DatePickerString
              placeholder="From date"
              value={dateFromStr}
              onChange={setDateFromStr}
              className="h-9 w-[160px] shrink-0 border-gray-200 text-sm"
            />
            <DatePickerString
              placeholder="To date"
              value={dateToStr}
              onChange={setDateToStr}
              className="h-9 w-[160px] shrink-0 border-gray-200 text-sm"
            />
          </div>
        </div>
      </div>

      {!isLoading && total === 0 ? (
        <EmptyState
          icon={User}
          iconClassName="h-12 w-12 text-gray-300"
          title="No candidates yet"
          description="Applications will appear here when candidates apply to your job postings."
          className="[&_p]:max-w-xs"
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
                        className="whitespace-nowrap text-[12px] font-medium uppercase tracking-wide text-[#6B7280]"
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
                ) : (
                  table.getRowModel().rows.map((row) => (
                    <TableRow
                      key={row.id}
                      className="cursor-pointer hover:bg-[#DBEAFE]/40"
                      onClick={() =>
                        router.push(
                          `/recruitment/candidates/${row.original.candidateId}`
                        )
                      }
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
                )}
              </TableBody>
            </Table>
          </div>

          {!isLoading && total > 0 ? (
            <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
              <p className="text-sm text-[#6B7280]">
                Showing{" "}
                <span className="font-medium text-[#111827]">
                  {from}–{to}
                </span>{" "}
                of <span className="font-medium text-[#111827]">{total}</span>
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  aria-label="Previous page"
                >
                  <ChevronLeft className="size-4" aria-hidden />
                </Button>
                <span className="text-sm text-[#6B7280]">
                  Page {page} of {totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9"
                  disabled={page >= totalPages}
                  onClick={() =>
                    setPage((p) => Math.min(totalPages, p + 1))
                  }
                  aria-label="Next page"
                >
                  <ChevronRight className="size-4" aria-hidden />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
