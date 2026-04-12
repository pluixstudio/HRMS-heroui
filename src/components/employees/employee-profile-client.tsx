"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { format } from "date-fns";
import {
  Building2,
  Calendar,
  ChevronRight,
  Download,
  FileText,
  Lock,
  MoreHorizontal,
  Trash2,
} from "lucide-react";
import {
  CONTRACT_NEXT_STATUS,
  CONTRACT_STATUS_LABEL,
  CONTRACT_TYPE_LABEL,
  contractStatusBadgeCn,
} from "@/lib/contract-ui";
import { useEmployee } from "@/hooks/useEmployee";
import {
  useAddEmployeeDocument,
  useDeleteEmployeeDocument,
} from "@/hooks/useEmployeeDocuments";
import {
  useDeactivateEmployee,
  useTerminateEmployee,
} from "@/hooks/useDeactivateEmployee";
import {
  employmentTypeLabel,
  employeeStatusBadgeStatus,
  employeeStatusLabel,
  maskBankDetails,
} from "@/lib/employee-format";
import { avatarFallbackClassName } from "@/lib/avatar-fallback";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { FileUpload, FileUploadButton } from "@/components/ui/file-upload";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import type { PayFrequency } from "@prisma/client";
import { trpc } from "@/lib/trpc/react";
import { GoalList } from "@/components/goals/GoalList";

const LOCKER_DOC_TABS = [
  { id: "all", label: "All" },
  { id: "contract", label: "Contract" },
  { id: "id", label: "ID" },
  { id: "certification", label: "Certification" },
  { id: "policy", label: "Policy" },
  { id: "payroll", label: "Payroll" },
  { id: "sick_cert", label: "Sick cert" },
  { id: "cv", label: "CV" },
  { id: "other", label: "Other" },
] as const;

const LOCKER_CATEGORY_LABEL: Record<string, string> = {
  contract: "Contract",
  id: "ID",
  certification: "Certification",
  policy: "Policy",
  payroll: "Payroll",
  sick_cert: "Sick cert",
  cv: "CV",
  other: "Other",
};

type LockerCategory = (typeof LOCKER_DOC_TABS)[number]["id"];
const LOCKER_UPLOAD_CATEGORIES = LOCKER_DOC_TABS.filter(
  (t) => t.id !== "all"
) as { id: Exclude<LockerCategory, "all">; label: string }[];

function payFrequencyLabel(p: PayFrequency): string {
  switch (p) {
    case "MONTHLY":
      return "Monthly";
    case "WEEKLY":
      return "Weekly";
    case "BIWEEKLY":
      return "Bi-weekly";
    default:
      return p;
  }
}

function probationLabel(
  d: "ZERO" | "THIRTY" | "SIXTY" | "NINETY"
): string {
  switch (d) {
    case "ZERO":
      return "None";
    case "THIRTY":
      return "30 days";
    case "SIXTY":
      return "60 days";
    case "NINETY":
      return "90 days";
    default:
      return d;
  }
}

function workLocationLabel(
  w: "OFFICE" | "REMOTE" | "HYBRID"
): string {
  switch (w) {
    case "OFFICE":
      return "Office";
    case "REMOTE":
      return "Remote";
    case "HYBRID":
      return "Hybrid";
    default:
      return w;
  }
}

type AuditChange = {
  field: string;
  oldValue?: unknown;
  newValue?: unknown;
};

function parseAuditMetadata(raw: unknown): AuditChange[] {
  if (!raw || typeof raw !== "object") return [];
  const m = raw as { changes?: AuditChange[] };
  return Array.isArray(m.changes) ? m.changes : [];
}

const EMPLOYMENT_HISTORY_TYPE_LABEL: Record<string, string> = {
  role_change: "Role change",
  promotion: "Promotion",
  salary_change: "Salary change",
  department_change: "Department change",
  status_change: "Status change",
};

function employmentHistoryBadgeClass(changeType: string): string {
  switch (changeType) {
    case "promotion":
      return "border-amber-200 bg-amber-50 text-amber-900";
    case "salary_change":
      return "border-emerald-200 bg-emerald-50 text-emerald-900";
    case "department_change":
      return "border-violet-200 bg-violet-50 text-violet-900";
    case "status_change":
      return "border-rose-200 bg-rose-50 text-rose-900";
    case "role_change":
    default:
      return "border-blue-200 bg-blue-50 text-blue-900";
  }
}

function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  const isEmptyString =
    typeof children === "string" &&
    (children === "—" || children.trim() === "—");
  return (
    <div className={cn("space-y-1", className)}>
      <p className="text-xs font-medium text-gray-500">{label}</p>
      <div
        className={cn(
          "text-sm",
          isEmptyString ? "text-gray-400" : "text-gray-900"
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function EmployeeProfileClient({ id }: { id: string }) {
  const router = useRouter();
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "admin";
  const canManageContracts =
    session?.user?.role === "admin" || session?.user?.role === "manager";

  const { data: e, isLoading, error } = useEmployee(id);
  const { data: goalPerm } = trpc.performance.canEditGoalsFor.useQuery(
    { employeeId: id },
    { enabled: !!id }
  );
  const { data: employmentHistory, isLoading: employmentHistoryLoading } =
    trpc.employees.getHistory.useQuery(
      { employeeId: id },
      { enabled: !!id }
    );
  const { data: lockerDocs, isLoading: lockerDocsLoading } =
    trpc.employeeDocuments.list.useQuery(
      { employeeId: id },
      { enabled: !!id }
    );
  const { data: employeeContracts, isLoading: contractsLoading } =
    trpc.contracts.byEmployee.useQuery(
      { employeeId: id },
      { enabled: !!id }
    );
  const utils = trpc.useUtils();
  const updateContractStatus = trpc.contracts.updateStatus.useMutation({
    onSuccess: async () => {
      await utils.contracts.byEmployee.invalidate({ employeeId: id });
      await utils.contracts.list.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Could not update status"),
  });
  const deleteContract = trpc.contracts.delete.useMutation({
    onSuccess: async () => {
      await utils.contracts.byEmployee.invalidate({ employeeId: id });
      await utils.contracts.list.invalidate();
      toast.success("Contract deleted");
    },
    onError: (e) => toast.error(e.message ?? "Could not delete"),
  });
  const addDoc = useAddEmployeeDocument();
  const delDoc = useDeleteEmployeeDocument();
  const deactivate = useDeactivateEmployee();
  const terminate = useTerminateEmployee();

  const [revealNational, setRevealNational] = React.useState(false);
  const [revealPps, setRevealPps] = React.useState(false);
  const [revealBank, setRevealBank] = React.useState(false);
  const [docTab, setDocTab] = React.useState<string>("all");
  const [uploadOpen, setUploadOpen] = React.useState(false);
  const [uploadName, setUploadName] = React.useState("");
  const [uploadCategory, setUploadCategory] =
    React.useState<Exclude<LockerCategory, "all">>("other");
  const [uploadFile, setUploadFile] = React.useState<File | null>(null);

  const canUploadLocker =
    session?.user?.role === "admin" || session?.user?.role === "manager";

  const filteredLockerDocs = React.useMemo(() => {
    if (!lockerDocs?.length) return [];
    if (docTab === "all") return lockerDocs;
    return lockerDocs.filter((d) => d.category === docTab);
  }, [lockerDocs, docTab]);

  React.useEffect(() => {
    if (!uploadOpen) return;
    setUploadName("");
    setUploadCategory("other");
    setUploadFile(null);
  }, [uploadOpen]);

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-32 rounded-xl bg-muted" />
        <div className="h-96 rounded-xl bg-muted" />
      </div>
    );
  }

  if (error || !e) {
    return (
      <EmptyState
        title="Employee not found"
        description="This profile may have been removed."
        action={
          <Button onClick={() => router.push("/people/employees")}>
            Back to list
          </Button>
        }
      />
    );
  }

  const initials = `${e.firstName[0] ?? ""}${e.lastName[0] ?? ""}`.toUpperCase();
  const avatarSeed = `${e.firstName}\0${e.lastName}`.toLowerCase();
  const address = e.address as Record<string, string> | null;
  const emergency = e.emergencyContact as Record<string, string> | null;
  const emergencyName =
    e.emergencyContactName ?? emergency?.name ?? null;
  const emergencyPhone =
    e.emergencyContactPhone ?? emergency?.phone ?? null;
  const emergencyRelationship =
    e.emergencyContactRelationship ?? emergency?.relationship ?? null;
  const legacyBank = e.bankDetails as Record<string, string> | null;
  const bankAccountDisplay =
    e.bankAccountNumber ?? legacyBank?.accountNumber ?? null;
  const bankSortDisplay =
    e.bankSortCode ?? legacyBank?.sortCode ?? null;
  const bank = maskBankDetails(e.bankDetails);

  function onAvatarPick(file: File | null) {
    if (!file) return;
    toast.info("Connect file storage to persist avatar updates.");
  }

  return (
    <div className="space-y-6">
      <div className="sticky top-0 z-20 -mx-4 border-b border-[#E2E8F0] bg-white px-4 py-4 shadow-sm sm:-mx-6 sm:px-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <div className="flex flex-wrap items-start gap-4">
              <Avatar className="h-20 w-20 border-2 border-border shadow-sm">
                {e.avatarUrl ? (
                  <AvatarImage src={e.avatarUrl} alt="" />
                ) : null}
                <AvatarFallback
                  className={cn("text-lg", avatarFallbackClassName(avatarSeed))}
                >
                  {initials}
                </AvatarFallback>
              </Avatar>
              <FileUploadButton
                id={`employee-${e.id}-avatar`}
                label="Upload photo"
                accept="image/*"
                onFileChange={onAvatarPick}
              />
            </div>
            <div className="min-w-0 space-y-2">
              <h1 className="text-2xl font-semibold tracking-tight text-[#111827]">
                {e.firstName} {e.lastName}
              </h1>
              <p className="text-sm text-muted-foreground">
                {e.jobTitle} · {e.department.name}
              </p>
              <p className="inline-flex font-mono text-xs text-gray-400 bg-gray-50 px-2 py-0.5 rounded">
                {e.employeeCode}
              </p>
              <Badge
                status={employeeStatusBadgeStatus(e.status)}
                className="mt-1"
              >
                {employeeStatusLabel(e.status)}
              </Badge>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" asChild>
              <Link href={`/people/employees/${id}/edit`}>Edit profile</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href={`/documents/generate?employeeId=${id}`}>
                Generate document
              </Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 rounded-md border border-gray-200"
                  aria-label="More actions"
                >
                  <MoreHorizontal className="h-4 w-4" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {isAdmin ? (
                  <>
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onClick={() =>
                        deactivate.mutate(
                          { id },
                          {
                            onSuccess: () => {
                              toast.success("Deactivated");
                              router.refresh();
                            },
                          }
                        )
                      }
                    >
                      Deactivate
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onClick={() =>
                        terminate.mutate(
                          { id },
                          {
                            onSuccess: () => {
                              toast.success("Terminated");
                              router.refresh();
                            },
                          }
                        )
                      }
                    >
                      Terminate
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                  </>
                ) : null}
                <DropdownMenuItem asChild>
                  <Link href="/search">View audit log</Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      <Tabs defaultValue="personal" className="space-y-6">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-0 rounded-none border-b border-gray-200 bg-transparent p-0">
          <TabsTrigger
            value="personal"
            className="relative rounded-none border-b-2 border-transparent bg-transparent px-4 py-2.5 text-sm font-medium text-gray-600 shadow-none transition-all duration-200 data-[state=active]:border-[#3B82F6] data-[state=active]:bg-transparent data-[state=active]:text-gray-900 data-[state=active]:shadow-none"
          >
            Personal Info
          </TabsTrigger>
          <TabsTrigger
            value="employment"
            className="relative rounded-none border-b-2 border-transparent bg-transparent px-4 py-2.5 text-sm font-medium text-gray-600 shadow-none transition-all duration-200 data-[state=active]:border-[#3B82F6] data-[state=active]:bg-transparent data-[state=active]:text-gray-900 data-[state=active]:shadow-none"
          >
            Employment
          </TabsTrigger>
          <TabsTrigger
            value="employment-history"
            className="relative rounded-none border-b-2 border-transparent bg-transparent px-4 py-2.5 text-sm font-medium text-gray-600 shadow-none transition-all duration-200 data-[state=active]:border-[#3B82F6] data-[state=active]:bg-transparent data-[state=active]:text-gray-900 data-[state=active]:shadow-none"
          >
            Employment history
          </TabsTrigger>
          <TabsTrigger
            value="history"
            className="relative rounded-none border-b-2 border-transparent bg-transparent px-4 py-2.5 text-sm font-medium text-gray-600 shadow-none transition-all duration-200 data-[state=active]:border-[#3B82F6] data-[state=active]:bg-transparent data-[state=active]:text-gray-900 data-[state=active]:shadow-none"
          >
            Audit log
          </TabsTrigger>
          <TabsTrigger
            value="documents"
            className="relative rounded-none border-b-2 border-transparent bg-transparent px-4 py-2.5 text-sm font-medium text-gray-600 shadow-none transition-all duration-200 data-[state=active]:border-[#3B82F6] data-[state=active]:bg-transparent data-[state=active]:text-gray-900 data-[state=active]:shadow-none"
          >
            Documents
          </TabsTrigger>
          <TabsTrigger
            value="contracts"
            className="relative rounded-none border-b-2 border-transparent bg-transparent px-4 py-2.5 text-sm font-medium text-gray-600 shadow-none transition-all duration-200 data-[state=active]:border-[#3B82F6] data-[state=active]:bg-transparent data-[state=active]:text-gray-900 data-[state=active]:shadow-none"
          >
            Contracts
          </TabsTrigger>
          <TabsTrigger
            value="leave"
            className="relative rounded-none border-b-2 border-transparent bg-transparent px-4 py-2.5 text-sm font-medium text-gray-600 shadow-none transition-all duration-200 data-[state=active]:border-[#3B82F6] data-[state=active]:bg-transparent data-[state=active]:text-gray-900 data-[state=active]:shadow-none"
          >
            Leave & Attendance
          </TabsTrigger>
          <TabsTrigger
            value="performance"
            className="relative rounded-none border-b-2 border-transparent bg-transparent px-4 py-2.5 text-sm font-medium text-gray-600 shadow-none transition-all duration-200 data-[state=active]:border-[#3B82F6] data-[state=active]:bg-transparent data-[state=active]:text-gray-900 data-[state=active]:shadow-none"
          >
            Performance
          </TabsTrigger>
        </TabsList>

        <TabsContent value="personal" className="space-y-6">
          <div className="grid gap-6 gap-x-8 md:grid-cols-2">
            <Field label="Full name">
              {e.firstName} {e.lastName}
            </Field>
            <Field label="Preferred name">
              {e.preferredName ?? "—"}
            </Field>
            <Field label="Date of birth">
              {e.dateOfBirth
                ? format(e.dateOfBirth, "PPP")
                : "—"}
            </Field>
            <Field label="Gender">{e.gender ?? "—"}</Field>
            <Field label="Work email">{e.email}</Field>
            <Field label="Personal email">
              {e.personalEmail ?? "—"}
            </Field>
            <Field label="Phone">{e.phone ?? "—"}</Field>
            <Field label="Visa">
              {e.visaType ?? "—"}
              {e.visaExpiry
                ? ` · exp. ${format(e.visaExpiry, "MMM yyyy")}`
                : ""}
            </Field>
            <Field label="Address" className="md:col-span-2">
              {(() => {
                const line =
                  address &&
                  [
                    address.line1,
                    address.line2,
                    address.city,
                    address.region,
                    address.postalCode,
                    address.country,
                  ]
                    .filter(Boolean)
                    .join(", ");
                if (!line) return "—";
                return <span>{line}</span>;
              })()}
            </Field>
            <Field label="Emergency Contact Name">
              {emergencyName ?? "—"}
            </Field>
            <Field label="Emergency Contact Phone">
              {emergencyPhone ?? "—"}
            </Field>
            <Field label="Relationship">
              {emergencyRelationship ?? "—"}
            </Field>
          </div>

          {isAdmin ? (
            <div className="mt-6 border-t border-gray-200 pt-6">
              <p className="mb-3 mt-4 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-amber-600">
                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                Admin only
              </p>
              <div className="grid gap-6 gap-x-8 md:grid-cols-2">
                <Field label="National ID">
                  <div className="flex flex-wrap items-center gap-2">
                    <Lock
                      className="h-3.5 w-3.5 shrink-0 text-amber-600"
                      aria-hidden
                    />
                    {e.nationalId ? (
                      <>
                        <span className="font-mono text-sm text-gray-900">
                          {revealNational ? e.nationalId : "•••••••••"}
                        </span>
                        <button
                          type="button"
                          className="text-xs text-blue-600 hover:underline"
                          onClick={() => setRevealNational((v) => !v)}
                        >
                          {revealNational ? "Hide" : "Reveal"}
                        </button>
                      </>
                    ) : (
                      <span className="text-sm text-gray-400">—</span>
                    )}
                  </div>
                </Field>
                <Field label="PPS Number">
                  <div className="flex flex-wrap items-center gap-2">
                    <Lock
                      className="h-3.5 w-3.5 shrink-0 text-amber-600"
                      aria-hidden
                    />
                    {e.ppsNumber ? (
                      <>
                        <span className="font-mono text-sm text-gray-900">
                          {revealPps ? e.ppsNumber : "•••••••••"}
                        </span>
                        <button
                          type="button"
                          className="text-xs text-blue-600 hover:underline"
                          onClick={() => setRevealPps((v) => !v)}
                        >
                          {revealPps ? "Hide" : "Reveal"}
                        </button>
                      </>
                    ) : (
                      <span className="text-sm text-gray-400">—</span>
                    )}
                  </div>
                </Field>
                <Field label="Bank Account">
                  <div className="flex flex-wrap items-center gap-2">
                    <Lock
                      className="h-3.5 w-3.5 shrink-0 text-amber-600"
                      aria-hidden
                    />
                    {bankAccountDisplay ? (
                      <>
                        <span className="font-mono text-sm text-gray-900">
                          {revealBank
                            ? bankAccountDisplay
                            : "•••••••••"}
                        </span>
                        <button
                          type="button"
                          className="text-xs text-blue-600 hover:underline"
                          onClick={() => setRevealBank((v) => !v)}
                        >
                          {revealBank ? "Hide" : "Reveal"}
                        </button>
                      </>
                    ) : (
                      <span className="text-sm text-gray-400">—</span>
                    )}
                  </div>
                </Field>
                <Field label="Sort Code">
                  <div className="flex flex-wrap items-center gap-2">
                    <Lock
                      className="h-3.5 w-3.5 shrink-0 text-amber-600"
                      aria-hidden
                    />
                    {bankSortDisplay ? (
                      <span className="font-mono text-sm text-gray-900">
                        {revealBank ? bankSortDisplay : "••••••••"}
                      </span>
                    ) : (
                      <span className="text-sm text-gray-400">—</span>
                    )}
                  </div>
                </Field>
                {e.bankDetails &&
                !bankAccountDisplay &&
                !bankSortDisplay ? (
                  <Field label="Bank details (legacy)" className="md:col-span-2">
                    <div className="flex flex-wrap items-start gap-2">
                      <Lock
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600"
                        aria-hidden
                      />
                      {revealBank ? (
                        <pre className="max-h-32 max-w-full overflow-auto rounded-md bg-muted p-2 text-xs text-gray-900">
                          {bank.full || "—"}
                        </pre>
                      ) : (
                        <span className="font-mono text-sm text-gray-900">
                          •••••••••
                        </span>
                      )}
                      <button
                        type="button"
                        className="text-xs text-blue-600 hover:underline"
                        onClick={() => setRevealBank((v) => !v)}
                      >
                        {revealBank ? "Hide" : "Reveal"}
                      </button>
                    </div>
                  </Field>
                ) : null}
              </div>
            </div>
          ) : null}
        </TabsContent>

        <TabsContent value="employment" className="space-y-6">
          <div className="grid gap-6 gap-x-8 md:grid-cols-2">
            <Field label="Job title">{e.jobTitle}</Field>
            <Field label="Department">{e.department.name}</Field>
            <Field label="Reporting manager">
              {e.manager
                ? `${e.manager.firstName} ${e.manager.lastName}`
                : "—"}
            </Field>
            <Field label="Employment type">
              {employmentTypeLabel(e.employmentType)}
            </Field>
            <Field label="Start date">
              {format(e.startDate, "PPP")}
            </Field>
            <Field label="Contract end">
              {e.contractEndDate
                ? format(e.contractEndDate, "PPP")
                : "—"}
            </Field>
            <Field label="Hours / week">
              {Number(e.hoursPerWeek)}
            </Field>
            <Field label="Pay frequency">
              {payFrequencyLabel(e.payFrequency)}
            </Field>
            {isAdmin ? (
              <Field label="Salary">
                {e.salary != null
                  ? `€${Number(e.salary).toLocaleString()}`
                  : "—"}
              </Field>
            ) : (
              <Field label="Salary">
                <span className="text-muted-foreground">Restricted</span>
              </Field>
            )}
            <Field label="Location">
              {workLocationLabel(e.workLocation)}
            </Field>
            <Field label="Probation">
              {probationLabel(e.probationDays)}
            </Field>
            <Field label="Notice period">
              {e.noticePeriod ?? "—"}
            </Field>
          </div>
        </TabsContent>

        <TabsContent value="employment-history" className="space-y-4">
          {employmentHistoryLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : !employmentHistory?.length ? (
            <p className="text-sm text-muted-foreground">
              No employment history recorded yet. Updates to role, salary,
              department, or status will appear here.
            </p>
          ) : (
            <div className="relative space-y-0 border-l border-border pl-6">
              {employmentHistory.map((row) => (
                <div key={row.id} className="relative pb-8 last:pb-0">
                  <span className="absolute -left-[25px] mt-1.5 h-3 w-3 rounded-full border-2 border-[#1E40AF] bg-white" />
                  <div className="rounded-lg border border-border bg-white p-4 shadow-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <time className="text-xs text-muted-foreground">
                        {format(row.effectiveDate, "PPp")}
                      </time>
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-xs font-medium",
                          employmentHistoryBadgeClass(row.changeType)
                        )}
                      >
                        {EMPLOYMENT_HISTORY_TYPE_LABEL[row.changeType] ??
                          row.changeType}
                      </Badge>
                    </div>
                    <p className="mt-2 flex flex-wrap items-center gap-1 text-sm text-gray-900">
                      <span className="text-muted-foreground">
                        {row.previousValue ?? "—"}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      <span className="font-medium">{row.newValue}</span>
                    </p>
                    {row.notes ? (
                      <p className="mt-2 text-xs text-muted-foreground">
                        {row.notes}
                      </p>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="history">
          <div className="relative space-y-0 border-l border-border pl-6">
            {e.auditLogs.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No history events yet.
              </p>
            ) : (
              e.auditLogs.map((log) => {
                const changes = parseAuditMetadata(log.metadata);
                return (
                  <div key={log.id} className="relative pb-8 last:pb-0">
                    <span className="absolute -left-[25px] mt-1.5 h-3 w-3 rounded-full border-2 border-[#1E40AF] bg-white" />
                    <div className="rounded-lg border border-border bg-white p-4 shadow-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <time className="text-xs text-muted-foreground">
                          {format(log.createdAt, "PPp")}
                        </time>
                        <Badge variant="outline">{log.action}</Badge>
                        <span className="text-xs text-muted-foreground">
                          {log.user?.email ?? "System"}
                        </span>
                      </div>
                      <ul className="mt-3 space-y-2 text-sm">
                        {changes.length === 0 ? (
                          <li className="text-muted-foreground">Record updated</li>
                        ) : (
                          changes.map((c, i) => (
                            <li key={i} className="flex flex-wrap items-center gap-1">
                              <Badge status="pending" className="font-mono text-[10px]">
                                {c.field}
                              </Badge>
                              <span className="text-muted-foreground">
                                {String(c.oldValue ?? "—")}
                              </span>
                              <ChevronRight className="h-3 w-3 text-muted-foreground" />
                              <span>{String(c.newValue ?? "—")}</span>
                            </li>
                          ))
                        )}
                      </ul>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </TabsContent>

        <TabsContent value="documents" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Stored files for this employee (file locker). Downloads are served
              securely from the app.
            </p>
            {canUploadLocker ? (
              <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
                <Button type="button" onClick={() => setUploadOpen(true)}>
                  Upload document
                </Button>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>Upload document</DialogTitle>
                  </DialogHeader>
                  <div className="grid gap-4 py-2">
                    <div className="space-y-2">
                      <Label htmlFor="locker-doc-name">Document name</Label>
                      <Input
                        id="locker-doc-name"
                        value={uploadName}
                        onChange={(ev) => setUploadName(ev.target.value)}
                        placeholder="e.g. Signed contract 2026"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Category</Label>
                      <Select
                        value={uploadCategory}
                        onValueChange={(v) =>
                          setUploadCategory(v as Exclude<LockerCategory, "all">)
                        }
                      >
                        <SelectTrigger aria-label="Document category">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {LOCKER_UPLOAD_CATEGORIES.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <FileUpload
                      id="locker-doc-file"
                      label="File"
                      value={uploadFile}
                      onFileChange={setUploadFile}
                    />
                  </div>
                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setUploadOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      disabled={!uploadFile || addDoc.isPending}
                      onClick={() => {
                        if (!uploadFile) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          const fileUrl = reader.result;
                          if (typeof fileUrl !== "string") {
                            toast.error("Could not read file");
                            return;
                          }
                          const name =
                            uploadName.trim() || uploadFile.name || "Document";
                          addDoc.mutate(
                            {
                              employeeId: id,
                              name,
                              category: uploadCategory,
                              fileUrl,
                              fileSize: uploadFile.size,
                              mimeType: uploadFile.type || undefined,
                            },
                            {
                              onSuccess: () => {
                                toast.success("Document uploaded");
                                setUploadOpen(false);
                              },
                              onError: (err) =>
                                toast.error(err.message ?? "Upload failed"),
                            }
                          );
                        };
                        reader.onerror = () =>
                          toast.error("Could not read file");
                        reader.readAsDataURL(uploadFile);
                      }}
                    >
                      {addDoc.isPending ? "Uploading…" : "Save"}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            {LOCKER_DOC_TABS.map((t) => (
              <Button
                key={t.id}
                type="button"
                size="sm"
                variant={docTab === t.id ? "secondary" : "outline"}
                onClick={() => setDocTab(t.id)}
              >
                {t.label}
              </Button>
            ))}
          </div>

          {lockerDocsLoading ? (
            <div className="h-24 animate-pulse rounded-xl bg-muted" />
          ) : !lockerDocs?.length ? (
            <EmptyState
              title="No documents yet"
              description="Upload contracts, ID copies, certifications, and other files for this employee."
            />
          ) : filteredLockerDocs.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No documents in this category.
            </p>
          ) : (
            <div className="rounded-xl border border-border bg-white">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Uploaded</TableHead>
                    <TableHead className="w-[120px]" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLockerDocs.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-muted-foreground" />
                          {d.name}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {LOCKER_CATEGORY_LABEL[d.category] ?? d.category}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {format(d.createdAt, "MMM d, yyyy")}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" asChild>
                            <a
                              href={`/api/employee/document/${d.id}`}
                              download
                              target="_blank"
                              rel="noreferrer"
                            >
                              <Download className="h-4 w-4" />
                            </a>
                          </Button>
                          {isAdmin ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive"
                              onClick={() =>
                                delDoc.mutate(
                                  { id: d.id },
                                  {
                                    onSuccess: () =>
                                      toast.success("Document removed"),
                                    onError: (err) =>
                                      toast.error(
                                        err.message ?? "Could not remove"
                                      ),
                                  }
                                )
                              }
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="contracts" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Employment contracts for this person. Manage lifecycle on the{" "}
              <Link
                href="/people/contracts"
                className="font-medium text-[#1E40AF] hover:underline"
              >
                Contracts
              </Link>{" "}
              page.
            </p>
          </div>
          {contractsLoading ? (
            <div className="h-24 animate-pulse rounded-xl bg-muted" />
          ) : !employeeContracts?.length ? (
            <EmptyState
              title="No contracts"
              description="Create a contract from the Contracts page under People."
            />
          ) : (
            <div className="rounded-xl border border-border bg-white">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Start</TableHead>
                    <TableHead>Sent</TableHead>
                    <TableHead className="w-[100px]" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {employeeContracts.map((c) => {
                    const next = CONTRACT_NEXT_STATUS[c.status];
                    return (
                      <TableRow key={c.id}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <FileText className="h-4 w-4 text-muted-foreground" />
                            {c.title}
                          </div>
                        </TableCell>
                        <TableCell>
                          {CONTRACT_TYPE_LABEL[c.contractType] ??
                            c.contractType}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={contractStatusBadgeCn(c.status)}
                          >
                            {CONTRACT_STATUS_LABEL[c.status] ?? c.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {c.startDate
                            ? format(c.startDate, "MMM d, yyyy")
                            : "—"}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {c.sentAt ? format(c.sentAt, "MMM d, yyyy") : "—"}
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1">
                            {c.hasFile ? (
                              <Button variant="ghost" size="icon" asChild>
                                <a
                                  href={`/api/contracts/${c.id}`}
                                  download
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  <Download className="h-4 w-4" />
                                </a>
                              </Button>
                            ) : null}
                            {canManageContracts ? (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label="Contract actions"
                                  >
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  {next && canManageContracts ? (
                                    <DropdownMenuItem
                                      disabled={updateContractStatus.isPending}
                                      onClick={() =>
                                        updateContractStatus.mutate({
                                          id: c.id,
                                          status: next as
                                            | "sent"
                                            | "partially_signed"
                                            | "signed"
                                            | "draft",
                                        })
                                      }
                                    >
                                      Move to{" "}
                                      {CONTRACT_STATUS_LABEL[next] ?? next}
                                    </DropdownMenuItem>
                                  ) : null}
                                  {isAdmin ? (
                                    <>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem
                                        className="text-destructive focus:text-destructive"
                                        disabled={deleteContract.isPending}
                                        onClick={() =>
                                          deleteContract.mutate({ id: c.id })
                                        }
                                      >
                                        <Trash2 className="mr-2 h-4 w-4" />
                                        Delete
                                      </DropdownMenuItem>
                                    </>
                                  ) : null}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            ) : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="leave" className="space-y-8">
          <div>
            <h3 className="mb-3 text-lg font-medium">Leave balance</h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {e.leaveBalances.map((b) => (
                <div
                  key={b.leaveTypeId}
                  className="rounded-xl border border-border bg-white p-5 shadow-sm"
                >
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {b.name}
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-[#111827]">
                    {b.remaining}{" "}
                    <span className="text-sm font-normal text-muted-foreground">
                      / {b.total} days
                    </span>
                  </p>
                  <div
                    className="mt-2 h-1 rounded-full bg-muted"
                    style={{
                      background: `linear-gradient(to right, ${b.colorHex} ${(b.remaining / Math.max(b.total, 1)) * 100}%, var(--muted) 0)`,
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
          <div>
            <h3 className="mb-3 text-lg font-medium">Leave history</h3>
            <div className="rounded-xl border border-border bg-white">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead>Dates</TableHead>
                    <TableHead>Days</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Approved by</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {e.leaveRequests.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-sm text-muted-foreground">
                        No leave requests.
                      </TableCell>
                    </TableRow>
                  ) : (
                    e.leaveRequests.map((lr) => (
                      <TableRow key={lr.id}>
                        <TableCell>{lr.leaveType.name}</TableCell>
                        <TableCell>
                          {format(lr.startDate, "MMM d")} –{" "}
                          {format(lr.endDate, "MMM d, yyyy")}
                        </TableCell>
                        <TableCell>{Number(lr.workingDays)}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{lr.status}</Badge>
                        </TableCell>
                        <TableCell>
                          {lr.approvedBy?.email ?? "—"}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
          <div>
            <h3 className="mb-3 text-lg font-medium">Attendance log</h3>
            <EmptyState
              icon={Calendar}
              title="No attendance records"
              description="Connect the time & attendance module to populate this log."
            />
          </div>
        </TabsContent>

        <TabsContent value="performance" className="space-y-8">
          <div>
            <h3 className="mb-3 text-lg font-medium">Reviews</h3>
            <div className="space-y-3">
              {e.performanceReviews.length === 0 ? (
                <p className="text-sm text-muted-foreground">No reviews yet.</p>
              ) : (
                e.performanceReviews.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-border bg-white p-4 shadow-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">{r.type.replace(/_/g, " ")}</span>
                      <Badge variant="outline">{r.status}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {format(r.periodStart, "MMM yyyy")} –{" "}
                      {format(r.periodEnd, "MMM yyyy")} · Reviewer:{" "}
                      {r.reviewer.email}
                    </p>
                    <p className="mt-2 text-sm">
                      Overall: {Number(r.overallScore).toFixed(1)}
                    </p>
                    {isAdmin ? (
                      <Button type="button" variant="outline" size="sm" className="mt-3" asChild>
                        <Link href={`/performance/probation/${r.id}`}>
                          Open review form
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </div>
          <GoalList
            employeeId={e.id}
            canEdit={goalPerm?.canEdit ?? false}
            title="Goals"
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
