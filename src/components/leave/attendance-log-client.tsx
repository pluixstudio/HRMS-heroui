"use client";

import * as React from "react";
import { format } from "date-fns";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@/server/routers/_root";
import { Clock, Download, Plus } from "lucide-react";
import { useDebounce } from "@/hooks/use-debounce";
import { useAttendanceLogs } from "@/hooks/useAttendanceLogs";
import { useDepartments } from "@/hooks/useDepartments";
import { useEmployees } from "@/hooks/useEmployees";
import { trpc } from "@/lib/trpc/react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { EmptyState } from "@/components/ui/empty-state";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Check, ChevronsUpDown } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { SearchInput } from "@/components/layout/search-input";
import { DatePickerString } from "@/components/ui/date-picker";

type RouterOutputs = inferRouterOutputs<AppRouter>;
type Row = RouterOutputs["leave"]["listAttendance"]["items"][number];

export function AttendanceLogClient() {
  const [dateFromStr, setDateFromStr] = React.useState("");
  const [dateToStr, setDateToStr] = React.useState("");
  const [searchInput, setSearchInput] = React.useState("");
  const debouncedSearch = useDebounce(searchInput, 300);
  const [page, setPage] = React.useState(1);
  const [departmentId, setDepartmentId] = React.useState<string>("all");
  const pageSize = 50;

  const dateFrom = dateFromStr
    ? new Date(`${dateFromStr}T12:00:00`)
    : undefined;
  const dateTo = dateToStr ? new Date(`${dateToStr}T12:00:00`) : undefined;

  const { data: departments } = useDepartments();

  const { data, isLoading } = useAttendanceLogs({
    dateFrom,
    dateTo,
    departmentId: departmentId === "all" ? undefined : departmentId,
    employeeSearch: debouncedSearch || undefined,
    page,
    pageSize,
  });

  const [exporting, setExporting] = React.useState(false);

  const [manualOpen, setManualOpen] = React.useState(false);
  const [empOpen, setEmpOpen] = React.useState(false);
  const [empSearch, setEmpSearch] = React.useState("");
  const debouncedEmpSearch = useDebounce(empSearch, 300);
  const { data: empData } = useEmployees({
    search: debouncedEmpSearch || undefined,
    page: 1,
    pageSize: 30,
  });
  const employees = empData?.items ?? [];

  const [selectedEmpId, setSelectedEmpId] = React.useState<string | null>(null);
  const [selectedEmpLabel, setSelectedEmpLabel] = React.useState<string | null>(
    null
  );
  const [entryDate, setEntryDate] = React.useState(
    format(new Date(), "yyyy-MM-dd")
  );
  const [clockIn, setClockIn] = React.useState("09:00");
  const [clockOut, setClockOut] = React.useState("17:00");
  const [notes, setNotes] = React.useState("");

  const utils = trpc.useUtils();
  function openManualEntry() {
    setSelectedEmpId(null);
    setSelectedEmpLabel(null);
    setEntryDate(format(new Date(), "yyyy-MM-dd"));
    setClockIn("09:00");
    setClockOut("17:00");
    setNotes("");
    setManualOpen(true);
  }

  const upsert = trpc.leave.upsertAttendance.useMutation({
    onSuccess: () => {
      toast.success("Attendance saved");
      setManualOpen(false);
      void utils.leave.listAttendance.invalidate();
      void utils.leave.listAttendanceForExport.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Failed"),
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const fromIdx = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const toIdx = Math.min(page * pageSize, total);

  function escapeCsvCell(v: string) {
    return `"${String(v).replace(/"/g, '""')}"`;
  }

  async function handleExport() {
    setExporting(true);
    try {
      const rows = await utils.leave.listAttendanceForExport.fetch({
        dateFrom,
        dateTo,
        departmentId: departmentId === "all" ? undefined : departmentId,
        employeeSearch: debouncedSearch || undefined,
      });
      const headers = [
        "Date",
        "Employee",
        "Email",
        "Clock in",
        "Clock out",
        "Hours",
        "Notes",
      ];
      const lines = [headers.map(escapeCsvCell).join(",")];
      for (const r of rows) {
        lines.push(
          [
            format(r.date, "yyyy-MM-dd"),
            `${r.employee.firstName} ${r.employee.lastName}`,
            r.employee.email,
            r.clockIn ? format(r.clockIn, "HH:mm") : "",
            r.clockOut ? format(r.clockOut, "HH:mm") : "",
            r.hoursWorked != null ? Number(r.hoursWorked).toFixed(2) : "",
            r.notes ?? "",
          ]
            .map(escapeCsvCell)
            .join(",")
        );
      }
      const blob = new Blob([lines.join("\n")], {
        type: "text/csv;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `attendance-${format(new Date(), "yyyyMMdd-HHmm")}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("CSV downloaded");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance"
        description="Clock-in and clock-out records."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              className="h-9 px-3 text-sm"
              onClick={() => void handleExport()}
              isDisabled={exporting}
            >
              <Download className="size-4 shrink-0" aria-hidden />
              Export CSV
            </Button>
            <Button
              type="button"
              variant="primary"
              className="h-9 px-4 text-sm"
              onClick={openManualEntry}
            >
              <Plus className="size-4 shrink-0" aria-hidden />
              Manual entry
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <SearchInput
          id="att-search"
          className="min-w-0 flex-1 max-w-sm"
          placeholder="Search employee…"
          value={searchInput}
          onChange={(e) => {
            setSearchInput(e.target.value);
            setPage(1);
          }}
          aria-label="Search employees"
        />
        <div className="space-y-1">
          <Label
            htmlFor="att-from"
            className="block text-xs font-medium text-gray-600"
          >
            From
          </Label>
          <DatePickerString
            id="att-from"
            className="h-9 w-[200px] shrink-0 border-gray-200 text-sm"
            placeholder="From date"
            value={dateFromStr}
            onChange={(v) => {
              setDateFromStr(v);
              setPage(1);
            }}
          />
        </div>
        <div className="space-y-1">
          <Label
            htmlFor="att-to"
            className="block text-xs font-medium text-gray-600"
          >
            To
          </Label>
          <DatePickerString
            id="att-to"
            className="h-9 w-[200px] shrink-0 border-gray-200 text-sm"
            placeholder="To date"
            value={dateToStr}
            onChange={(v) => {
              setDateToStr(v);
              setPage(1);
            }}
          />
        </div>
        <div className="w-44 space-y-1">
          <Label
            htmlFor="att-dept"
            className="block text-xs font-medium text-gray-600"
          >
            Department
          </Label>
          <Select
            value={departmentId}
            onValueChange={(v) => {
              setDepartmentId(v);
              setPage(1);
            }}
          >
            <SelectTrigger id="att-dept" className="h-9 w-full">
              <SelectValue placeholder="All" />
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

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="max-h-[min(70vh,640px)] overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-white shadow-[0_1px_0_0_#e5e7eb]">
              <TableRow className="hover:bg-transparent">
                <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Date
                </TableHead>
                <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Employee
                </TableHead>
                <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Clock in
                </TableHead>
                <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Clock out
                </TableHead>
                <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Hours
                </TableHead>
                <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Notes
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i} className="h-12">
                    {Array.from({ length: 6 }).map((_, j) => (
                      <TableCell key={j} className="py-3">
                        <Skeleton className="h-4 w-24" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : items.length ? (
                items.map((r: Row) => (
                  <TableRow
                    key={r.id}
                    className="h-12 transition-colors hover:bg-[#E8F5E9]/50"
                  >
                    <TableCell className="whitespace-nowrap text-sm">
                      {format(r.date, "d MMM yyyy")}
                    </TableCell>
                    <TableCell>
                      <div className="flex min-w-[200px] items-center gap-2">
                        <Avatar className="size-8">
                          <AvatarImage
                            src={r.employee.avatarUrl ?? undefined}
                            alt=""
                          />
                          <AvatarFallback className="text-xs">
                            {r.employee.firstName[0]}
                            {r.employee.lastName[0]}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm font-medium">
                          {r.employee.firstName} {r.employee.lastName}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {r.clockIn ? format(r.clockIn, "HH:mm") : "—"}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {r.clockOut ? format(r.clockOut, "HH:mm") : "—"}
                    </TableCell>
                    <TableCell className="text-sm">
                      {r.hoursWorked != null
                        ? Number(r.hoursWorked).toFixed(2)
                        : "—"}
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate text-sm text-muted-foreground">
                      {r.notes ?? "—"}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="h-40 p-0">
                    <EmptyState
                      icon={Clock}
                      title="No attendance records"
                      description="Adjust filters or add a manual entry."
                      action={
                        <Button
                          type="button"
                          variant="primary"
                          className="h-9 px-4 text-sm"
                          onClick={openManualEntry}
                        >
                          + Manual entry
                        </Button>
                      }
                    />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {total > 0 ? (
        <>
          <p className="text-sm text-muted-foreground">
            Showing {fromIdx}–{toIdx} of {total} records
          </p>
          <div className="flex gap-2">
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
              isDisabled={page * pageSize >= total}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </>
      ) : null}

      <Dialog open={manualOpen} onOpenChange={setManualOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Manual attendance entry</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Employee</Label>
              <Popover open={empOpen} onOpenChange={setEmpOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full justify-between font-normal"
                    aria-expanded={empOpen}
                  >
                    {selectedEmpLabel ?? "Search employee…"}
                    <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                  <Command shouldFilter={false}>
                    <CommandInput
                      placeholder="Search…"
                      value={empSearch}
                      onValueChange={setEmpSearch}
                    />
                    <CommandList>
                      <CommandEmpty>No employee found.</CommandEmpty>
                      <CommandGroup>
                        {employees.map((e) => (
                          <CommandItem
                            key={e.id}
                            value={e.id}
                            onSelect={() => {
                              setSelectedEmpId(e.id);
                              setSelectedEmpLabel(
                                `${e.firstName} ${e.lastName} · ${e.email}`
                              );
                              setEmpOpen(false);
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 size-4",
                                selectedEmpId === e.id
                                  ? "opacity-100"
                                  : "opacity-0"
                              )}
                            />
                            {e.firstName} {e.lastName}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-2">
              <Label htmlFor="att-date">Date</Label>
              <DatePickerString
                id="att-date"
                placeholder="Entry date"
                value={entryDate}
                onChange={setEntryDate}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="att-in">Clock in</Label>
                <Input
                  id="att-in"
                  type="time"
                  value={clockIn}
                  onChange={(e) => setClockIn(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="att-out">Clock out</Label>
                <Input
                  id="att-out"
                  type="time"
                  value={clockOut}
                  onChange={(e) => setClockOut(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="att-notes">Notes (optional)</Label>
              <Input
                id="att-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setManualOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              isDisabled={!selectedEmpId || upsert.isPending}
              onClick={() => {
                if (!selectedEmpId) return;
                upsert.mutate({
                  employeeId: selectedEmpId,
                  date: new Date(`${entryDate}T12:00:00`),
                  clockIn,
                  clockOut,
                  notes: notes || undefined,
                });
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
