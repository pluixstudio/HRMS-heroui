"use client";

import * as React from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  Download,
  FileText,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useSession } from "next-auth/react";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@/server/routers/_root";
import { useDebounce } from "@/hooks/use-debounce";
import { trpc } from "@/lib/trpc/react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { FileUpload } from "@/components/ui/file-upload";
import { DatePickerString } from "@/components/ui/date-picker";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "sonner";
import {
  CONTRACT_NEXT_STATUS,
  CONTRACT_STATUS_LABEL,
  CONTRACT_TYPE_LABEL,
  contractStatusBadgeCn,
} from "@/lib/contract-ui";
import { cn, formControlIconSvg } from "@/lib/utils";

type ContractRow = inferRouterOutputs<AppRouter>["contracts"]["list"][number];

const CONTRACT_TYPES = [
  { value: "full_time", label: "Full-time" },
  { value: "part_time", label: "Part-time" },
  { value: "fixed_term", label: "Fixed term" },
  { value: "contractor", label: "Contractor" },
] as const;

const STATUSES = [
  { value: "draft", label: "Draft" },
  { value: "sent", label: "Sent" },
  { value: "partially_signed", label: "Partially signed" },
  { value: "signed", label: "Signed" },
] as const;

export function ContractsPageClient() {
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "admin";

  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [typeFilter, setTypeFilter] = React.useState<string>("all");
  const [modalOpen, setModalOpen] = React.useState(false);
  const [empSearch, setEmpSearch] = React.useState("");
  const debouncedEmpSearch = useDebounce(empSearch, 300);
  const [pickedEmployee, setPickedEmployee] = React.useState<{
    id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
  } | null>(null);
  const [title, setTitle] = React.useState("");
  const [contractType, setContractType] = React.useState<
    (typeof CONTRACT_TYPES)[number]["value"]
  >("full_time");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);

  const utils = trpc.useUtils();
  const { data: employeesSearch } = trpc.employees.list.useQuery(
    {
      search: debouncedEmpSearch.trim() || undefined,
      page: 1,
      pageSize: 15,
    },
    { enabled: modalOpen }
  );

  const listInput = {
    status:
      statusFilter === "all"
        ? undefined
        : (statusFilter as (typeof STATUSES)[number]["value"]),
    contractType:
      typeFilter === "all"
        ? undefined
        : (typeFilter as (typeof CONTRACT_TYPES)[number]["value"]),
  };

  const { data: rows, isLoading } = trpc.contracts.list.useQuery(listInput);

  const createMut = trpc.contracts.create.useMutation({
    onSuccess: async () => {
      toast.success("Contract created");
      setModalOpen(false);
      await utils.contracts.list.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Could not create"),
  });

  const updateStatusMut = trpc.contracts.updateStatus.useMutation({
    onSuccess: async () => {
      toast.success("Status updated");
      await utils.contracts.list.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Could not update"),
  });

  const deleteMut = trpc.contracts.delete.useMutation({
    onSuccess: async () => {
      toast.success("Contract deleted");
      await utils.contracts.list.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Could not delete"),
  });

  React.useEffect(() => {
    if (!modalOpen) return;
    setEmpSearch("");
    setPickedEmployee(null);
    setTitle("");
    setContractType("full_time");
    setStartDate("");
    setEndDate("");
    setNotes("");
    setFile(null);
  }, [modalOpen]);

  function submitCreate() {
    if (!pickedEmployee) {
      toast.error("Select an employee");
      return;
    }
    if (!title.trim()) {
      toast.error("Enter a contract title");
      return;
    }
    const run = (fileUrl: string | null) => {
      createMut.mutate({
        employeeId: pickedEmployee.id,
        title: title.trim(),
        contractType,
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
        notes: notes.trim() || null,
        fileUrl,
      });
    };
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        const r = reader.result;
        if (typeof r !== "string") {
          toast.error("Could not read file");
          return;
        }
        run(r);
      };
      reader.onerror = () => toast.error("Could not read file");
      reader.readAsDataURL(file);
    } else {
      run(null);
    }
  }

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Contracts"
        description="Track employment contracts, send for signature, and archive signed copies."
        actions={
          <Button
            type="button"
            variant="primary"
            onClick={() => setModalOpen(true)}
          >
            <Plus className="mr-2 h-4 w-4" />
            New contract
          </Button>
        }
      />

      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">Status</Label>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {STATUSES.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">Type</Label>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              {CONTRACT_TYPES.map((t) => (
                <SelectItem key={t.value} value={t.value}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-white">
        {isLoading ? (
          <div className="h-40 animate-pulse bg-muted/40" />
        ) : !rows?.length ? (
          <EmptyState
            title="No contracts"
            description="Create a contract and attach a file when ready."
            className="py-16"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Start</TableHead>
                <TableHead>Sent</TableHead>
                <TableHead className="w-[100px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <ContractTableRow
                  key={row.id}
                  row={row}
                  isAdmin={isAdmin}
                  onAdvance={(next) =>
                    updateStatusMut.mutate({
                      id: row.id,
                      status: next as
                        | "sent"
                        | "partially_signed"
                        | "signed"
                        | "draft",
                    })
                  }
                  advancing={updateStatusMut.isPending}
                  onDelete={() => deleteMut.mutate({ id: row.id })}
                  deleting={deleteMut.isPending}
                />
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New contract</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="space-y-2">
              <Label>Employee</Label>
              {pickedEmployee ? (
                <div className="flex items-center justify-between rounded-md border border-border bg-muted/30 px-3 py-2 text-sm">
                  <span>
                    {pickedEmployee.firstName} {pickedEmployee.lastName}{" "}
                    <span className="text-muted-foreground">
                      ({pickedEmployee.employeeCode})
                    </span>
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setPickedEmployee(null)}
                  >
                    Change
                  </Button>
                </div>
              ) : (
                <>
                  <div className={cn("relative", formControlIconSvg)}>
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      className="pl-9"
                      placeholder="Search by name, email, or code…"
                      value={empSearch}
                      onChange={(e) => setEmpSearch(e.target.value)}
                    />
                  </div>
                  <div className="max-h-44 overflow-y-auto rounded-md border border-border">
                    {(employeesSearch?.items ?? []).length === 0 ? (
                      <p className="p-3 text-sm text-muted-foreground">
                        {debouncedEmpSearch.trim()
                          ? "No matches."
                          : "Type to search employees."}
                      </p>
                    ) : (
                      <ul className="divide-y divide-border">
                        {employeesSearch!.items.map((emp) => (
                          <li key={emp.id}>
                            <button
                              type="button"
                              className="flex w-full flex-col items-start px-3 py-2 text-left text-sm hover:bg-muted/50"
                              onClick={() =>
                                setPickedEmployee({
                                  id: emp.id,
                                  firstName: emp.firstName,
                                  lastName: emp.lastName,
                                  employeeCode: emp.employeeCode,
                                })
                              }
                            >
                              <span className="font-medium">
                                {emp.firstName} {emp.lastName}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {emp.employeeCode} · {emp.email}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="c-title">Contract title</Label>
              <Input
                id="c-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. 2026 employment agreement"
              />
            </div>
            <div className="space-y-2">
              <Label>Type</Label>
              <Select
                value={contractType}
                onValueChange={(v) =>
                  setContractType(v as (typeof CONTRACT_TYPES)[number]["value"])
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CONTRACT_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="c-start">Start date</Label>
                <DatePickerString
                  id="c-start"
                  placeholder="Start date (optional)"
                  className="max-w-full"
                  value={startDate}
                  onChange={setStartDate}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="c-end">End date</Label>
                <DatePickerString
                  id="c-end"
                  placeholder="End date (optional)"
                  className="max-w-full"
                  value={endDate}
                  onChange={setEndDate}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="c-notes">Notes</Label>
              <Textarea
                id="c-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Internal notes (optional)"
              />
            </div>
            <FileUpload
              id="c-file"
              label="File (optional)"
              value={file}
              onFileChange={setFile}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              isDisabled={createMut.isPending}
              onClick={() => submitCreate()}
            >
              {createMut.isPending ? "Saving…" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ContractTableRow({
  row,
  isAdmin,
  onAdvance,
  advancing,
  onDelete,
  deleting,
}: {
  row: ContractRow;
  isAdmin: boolean;
  onAdvance: (next: string) => void;
  advancing: boolean;
  onDelete: () => void;
  deleting: boolean;
}) {
  const next = CONTRACT_NEXT_STATUS[row.status];

  return (
    <TableRow>
      <TableCell>
        <Link
          href={`/people/employees/${row.employee.id}`}
          className="font-medium text-[#2E7D32] hover:underline"
        >
          {row.employee.firstName} {row.employee.lastName}
        </Link>
        <p className="text-xs text-muted-foreground">
          {row.employee.employeeCode}
        </p>
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="font-medium">{row.title}</span>
        </div>
      </TableCell>
      <TableCell>
        {CONTRACT_TYPE_LABEL[row.contractType] ?? row.contractType}
      </TableCell>
      <TableCell>
        <Badge variant="outline" className={contractStatusBadgeCn(row.status)}>
          {CONTRACT_STATUS_LABEL[row.status] ?? row.status}
        </Badge>
      </TableCell>
      <TableCell className="text-sm text-muted-foreground">
        {row.startDate ? format(row.startDate, "MMM d, yyyy") : "—"}
      </TableCell>
      <TableCell className="text-sm text-muted-foreground">
        {row.sentAt ? format(row.sentAt, "MMM d, yyyy") : "—"}
      </TableCell>
      <TableCell>
        <div className="flex justify-end gap-1">
          {row.hasFile ? (
            <a
              href={`/api/contracts/${row.id}`}
              download
              target="_blank"
              rel="noreferrer"
              className={cn(
                buttonVariants({
                  variant: "ghost",
                  size: "md",
                  isIconOnly: true,
                }),
                "font-semibold inline-flex"
              )}
            >
              <Download className="h-4 w-4" />
            </a>
          ) : null}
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
                  "font-semibold"
                )}
                aria-label="Actions"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {next ? (
                <DropdownMenuItem
                  disabled={advancing}
                  onClick={() => onAdvance(next)}
                >
                  Move to {CONTRACT_STATUS_LABEL[next] ?? next}
                </DropdownMenuItem>
              ) : null}
              {isAdmin ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    disabled={deleting}
                    onClick={() => onDelete()}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </TableCell>
    </TableRow>
  );
}
