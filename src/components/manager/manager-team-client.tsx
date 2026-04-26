"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { useDebounce } from "@/hooks/use-debounce";
import { trpc } from "@/lib/trpc/react";
import { cn } from "@/lib/utils";
import {
  employmentTypeLabel,
  employeeStatusBadgeStatus,
  employeeStatusLabel,
  probationDaysLabel,
} from "@/lib/employee-format";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PerformanceReviewType, ProbationDays } from "@prisma/client";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MoreHorizontal, Users } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";

const PROBATION_REVIEW_OPTIONS: {
  value: PerformanceReviewType;
  label: string;
}[] = [
  { value: PerformanceReviewType.PROBATION_30, label: "30-day probation review" },
  { value: PerformanceReviewType.PROBATION_60, label: "60-day probation review" },
  { value: PerformanceReviewType.PROBATION_90, label: "90-day probation review" },
];

export function ManagerTeamClient() {
  const router = useRouter();
  const [search, setSearch] = React.useState("");
  const debounced = useDebounce(search, 300);
  const [page, setPage] = React.useState(1);
  const pageSize = 20;

  const { data, isLoading } = trpc.employees.listDirectReports.useQuery({
    search: debounced.trim() || undefined,
    page,
    pageSize,
  });

  const utils = trpc.useUtils();
  const [reviewOpen, setReviewOpen] = React.useState(false);
  const [reviewEmployeeId, setReviewEmployeeId] = React.useState<string | null>(
    null
  );
  const [reviewType, setReviewType] = React.useState<PerformanceReviewType>(
    PerformanceReviewType.PROBATION_30
  );

  const ensureReview = trpc.performance.ensureProbationReviewForDirectReport.useMutation(
    {
      onSuccess: () => {
        toast.success("Review scheduled");
        setReviewOpen(false);
        setReviewEmployeeId(null);
        void utils.performance.invalidate();
      },
      onError: (e) => toast.error(e.message ?? "Could not schedule review"),
    }
  );

  function openReviewDialog(employeeId: string) {
    setReviewEmployeeId(employeeId);
    setReviewType(PerformanceReviewType.PROBATION_30);
    setReviewOpen(true);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team members"
        description="Your direct reports."
      />

      <Input
        placeholder="Search by name, email, or code…"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
        className="w-full max-w-sm"
      />

      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-lg" />
      ) : !data?.total ? (
        <EmptyState
          title="No direct reports"
          description="Employees assigned to you as their manager appear here."
          icon={Users}
          iconClassName="h-10 w-10 text-gray-300"
        >
          <p className="text-center text-xs text-gray-500">
            Contact HR to assign team members.
          </p>
        </EmptyState>
      ) : (
        <>
          <div className="rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Job title</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Probation</TableHead>
                  <TableHead>Start</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-[52px] text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((row) => (
                  <TableRow
                    key={row.id}
                    className="cursor-pointer"
                    onClick={() => router.push(`/manager/team/${row.id}`)}
                  >
                    <TableCell>
                      <div className="flex items-center gap-2 font-medium text-foreground">
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={row.avatarUrl ?? undefined} />
                          <AvatarFallback className="text-xs">
                            {row.firstName[0]}
                            {row.lastName[0]}
                          </AvatarFallback>
                        </Avatar>
                        <span>
                          {row.firstName} {row.lastName}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-gray-500">
                      {row.employeeCode}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {row.department.name}
                    </TableCell>
                    <TableCell>{row.jobTitle}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {employmentTypeLabel(row.employmentType)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      <span className="text-xs">
                        {row.probationDays === ProbationDays.ZERO
                          ? "—"
                          : probationDaysLabel(row.probationDays)}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {format(row.startDate, "d MMM yyyy")}
                    </TableCell>
                    <TableCell>
                      {row.status === "ACTIVE" ? (
                        <span className="inline-flex items-center rounded-full border border-green-200 bg-green-50 px-2.5 py-0.5 text-xs font-medium text-green-700">
                          Active
                        </span>
                      ) : (
                        <Badge status={employeeStatusBadgeStatus(row.status)}>
                          {employeeStatusLabel(row.status)}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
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
                              "font-semibold min-h-9 min-w-9"
                            )}
                            title="View Profile | View Leave History | Start Review"
                            aria-label={`Actions for ${row.firstName} ${row.lastName}`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                          <DropdownMenuLabel>Actions</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem asChild>
                            <Link
                              href={`/manager/team/${row.id}`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              View Profile
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation();
                              openReviewDialog(row.id);
                            }}
                          >
                            Start Review
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild>
                            <Link
                              href={`/manager/team/${row.id}#leave-history`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              View Leave History
                            </Link>
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {data.totalPages > 1 ? (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                Page {page} of {data.totalPages}
              </span>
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
                  isDisabled={page >= data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}

      <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request probation review</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Creates a scheduled probation milestone review for this team member
            if one does not already exist. For full appraisals, contact HR.
          </p>
          <div className="space-y-2">
            <Label>Review type</Label>
            <Select
              value={reviewType}
              onValueChange={(v) =>
                setReviewType(v as PerformanceReviewType)
              }
            >
              <SelectTrigger className="min-h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PROBATION_REVIEW_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setReviewOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              isDisabled={!reviewEmployeeId || ensureReview.isPending}
              onClick={() => {
                if (!reviewEmployeeId) return;
                ensureReview.mutate({
                  employeeId: reviewEmployeeId,
                  reviewType,
                });
              }}
            >
              Schedule
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
