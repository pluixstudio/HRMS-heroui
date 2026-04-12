"use client";

import * as React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileStack,
  MoreHorizontal,
  RefreshCw,
  Ban,
  Search,
} from "lucide-react";
import type { SignatureStatus } from "@prisma/client";
import {
  useGeneratedDocumentsList,
  useResendDocument,
  useVoidDocument,
} from "@/hooks/useDocuments";
import { useEmployees } from "@/hooks/useEmployees";
import { useDebounce } from "@/hooks/use-debounce";
import { signatureStatusBadge, signatureStatusLabel } from "@/lib/document-ui";
import { trpc } from "@/lib/trpc/react";
import { cn, formControlIconSvg } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { format, formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { DatePickerString } from "@/components/ui/date-picker";

const SIG_FILTERS: (SignatureStatus | "all")[] = [
  "all",
  "NONE",
  "PENDING",
  "SIGNED",
  "VOIDED",
  "EXPIRED",
];

const PAGE_SIZE = 15;

type RowT = NonNullable<
  ReturnType<typeof useGeneratedDocumentsList>["data"]
>["items"][number];

export function DocumentLogClient() {
  const utils = trpc.useUtils();
  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [sig, setSig] = React.useState<(typeof SIG_FILTERS)[number]>("all");
  const [employeeId, setEmployeeId] = React.useState<string>("all");
  const [dateFrom, setDateFrom] = React.useState("");
  const [dateTo, setDateTo] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [voidId, setVoidId] = React.useState<string | null>(null);

  const { data: employeesData } = useEmployees({
    page: 1,
    pageSize: 200,
  });
  const employees = employeesData?.items ?? [];

  React.useEffect(() => {
    setPage(1);
  }, [debouncedSearch, sig, employeeId, dateFrom, dateTo]);

  const filters = React.useMemo(
    () => ({
      search: debouncedSearch.trim() || undefined,
      signatureStatus: sig === "all" ? undefined : sig,
      employeeId: employeeId === "all" ? undefined : employeeId,
      dateFrom: dateFrom ? new Date(`${dateFrom}T00:00:00`) : undefined,
      dateTo: dateTo ? new Date(`${dateTo}T00:00:00`) : undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    [debouncedSearch, sig, employeeId, dateFrom, dateTo, page]
  );

  const { data, isLoading } = useGeneratedDocumentsList(filters);
  const rows = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);

  const voidDoc = useVoidDocument();
  const resend = useResendDocument();

  const filtersActive =
    debouncedSearch.trim() !== "" ||
    sig !== "all" ||
    employeeId !== "all" ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  return (
    <div className="mx-auto max-w-screen-xl space-y-6">
      <PageHeader
        title="Document log"
        description="All generated documents and signature statuses."
      />

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
        <div
          className={cn(
            "relative min-w-[200px] flex-1 max-w-md",
            formControlIconSvg
          )}
        >
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#6B7280]" />
          <Input
            className="h-10 pl-9"
            placeholder="Search document or employee…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-[#6B7280]">Signature status</Label>
          <Select value={sig} onValueChange={(v) => setSig(v as typeof sig)}>
            <SelectTrigger className="h-10 w-[200px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SIG_FILTERS.map((s) => (
                <SelectItem key={s} value={s}>
                  {s === "all" ? "All" : signatureStatusLabel(s)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-[#6B7280]">Employee</Label>
          <Select value={employeeId} onValueChange={setEmployeeId}>
            <SelectTrigger className="h-10 w-[220px]">
              <SelectValue placeholder="All employees" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All employees</SelectItem>
              {employees.map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  {e.firstName} {e.lastName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="df" className="text-xs text-[#6B7280]">
            From
          </Label>
          <DatePickerString
            id="df"
            className="h-10 w-[200px]"
            placeholder="From date"
            value={dateFrom}
            onChange={setDateFrom}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="dt" className="text-xs text-[#6B7280]">
            To
          </Label>
          <DatePickerString
            id="dt"
            className="h-10 w-[200px]"
            placeholder="To date"
            value={dateTo}
            onChange={setDateTo}
          />
        </div>
      </div>

      {!isLoading && total === 0 && !filtersActive ? (
        <EmptyState
          icon={FileStack}
          title="No documents generated yet"
          description="Complete the generator wizard to create documents and track signatures here."
          actionLabel="Generate document"
          onAction={() => {
            window.location.href = "/documents/generate";
          }}
        />
      ) : (
        <>
          <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-sm">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-[12px] font-medium uppercase tracking-wide text-[#6B7280]">
                    Document
                  </TableHead>
                  <TableHead className="text-[12px] font-medium uppercase tracking-wide text-[#6B7280]">
                    Employee
                  </TableHead>
                  <TableHead className="text-[12px] font-medium uppercase tracking-wide text-[#6B7280]">
                    Template
                  </TableHead>
                  <TableHead className="text-[12px] font-medium uppercase tracking-wide text-[#6B7280]">
                    Generated by
                  </TableHead>
                  <TableHead className="text-[12px] font-medium uppercase tracking-wide text-[#6B7280]">
                    Date
                  </TableHead>
                  <TableHead className="text-[12px] font-medium uppercase tracking-wide text-[#6B7280]">
                    Signature
                  </TableHead>
                  <TableHead className="w-[48px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <TableRow key={i}>
                      {Array.from({ length: 7 }).map((_, j) => (
                        <TableCell key={j}>
                          <div className="h-4 animate-pulse rounded bg-[#F8FAFC]" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : rows.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-12 text-center text-sm text-[#6B7280]"
                    >
                      No documents match your filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((r) => (
                    <EmployeeDocRow
                      key={r.id}
                      r={r}
                      onVoid={() => setVoidId(r.id)}
                      onResend={() =>
                        resend.mutate(
                          { id: r.id },
                          {
                            onSuccess: () => {
                              toast.success("Resend recorded");
                              void utils.documents.listGeneratedDocuments.invalidate();
                            },
                            onError: (e) =>
                              toast.error(e.message ?? "Failed"),
                          }
                        )
                      }
                    />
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
                  <ChevronLeft className="size-4" />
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
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}

      <ConfirmModal
        open={Boolean(voidId)}
        onOpenChange={(o) => !o && setVoidId(null)}
        title="Void this document?"
        description="Signing links will be invalidated. This action should be used when an envelope was issued by mistake."
        confirmLabel="Void document"
        danger
        loading={voidDoc.isPending}
        onConfirm={async () => {
          if (!voidId) return;
          try {
            await voidDoc.mutateAsync({ id: voidId });
            toast.success("Document voided");
            void utils.documents.listGeneratedDocuments.invalidate();
          } catch (e) {
            toast.error(
              e instanceof Error ? e.message : "Could not void document"
            );
            throw e;
          }
        }}
      />
    </div>
  );
}

function EmployeeDocRow({
  r,
  onVoid,
  onResend,
}: {
  r: RowT;
  onVoid: () => void;
  onResend: () => void;
}) {
  const initials = `${r.employee.firstName?.[0] ?? ""}${r.employee.lastName?.[0] ?? ""}`.toUpperCase() || "?";

  return (
    <TableRow className="hover:bg-[#DBEAFE]/30">
      <TableCell className="font-medium text-[#111827]">{r.name}</TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <Avatar className="size-8 border border-[#E2E8F0]">
            {r.employee.avatarUrl ? (
              <AvatarImage src={r.employee.avatarUrl} alt="" />
            ) : null}
            <AvatarFallback className="text-[10px]">{initials}</AvatarFallback>
          </Avatar>
          <span className="text-sm text-[#374151]">
            {r.employee.firstName} {r.employee.lastName}
          </span>
        </div>
      </TableCell>
      <TableCell className="text-sm text-[#6B7280]">
        {r.template?.name ?? "—"}
      </TableCell>
      <TableCell className="text-sm text-[#6B7280]">{r.authorLabel}</TableCell>
      <TableCell
        className="whitespace-nowrap text-sm text-[#6B7280]"
        title={format(r.createdAt, "PPpp")}
      >
        {formatDistanceToNow(r.createdAt, { addSuffix: true })}
      </TableCell>
      <TableCell>
        <Badge status={signatureStatusBadge(r.signatureStatus)}>
          {signatureStatusLabel(r.signatureStatus)}
        </Badge>
      </TableCell>
      <TableCell>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              aria-label="Actions"
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <a
                href={r.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Eye className="mr-2 size-4" />
                View
              </a>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href={r.fileUrl} download={`${r.name}.html`}>
                <Download className="mr-2 size-4" />
                Download
              </a>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onResend}>
              <RefreshCw className="mr-2 size-4" />
              Resend
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              disabled={r.signatureStatus === "VOIDED"}
              onClick={onVoid}
            >
              <Ban className="mr-2 size-4" />
              Void
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
}
