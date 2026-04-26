"use client";

import * as React from "react";
import Link from "next/link";
import { format } from "date-fns";
import { ArrowLeft } from "lucide-react";
import { trpc } from "@/lib/trpc/react";
import {
  employmentTypeLabel,
  employeeStatusLabel,
} from "@/lib/employee-format";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {Card, CardBody, CardHeader} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { LeaveRequestStatus, PayFrequency } from "@prisma/client";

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

function formatAddress(raw: unknown): string {
  if (!raw || typeof raw !== "object") return "—";
  const o = raw as Record<string, unknown>;
  const parts = [
    o.line1,
    o.line2,
    [o.city, o.region, o.postalCode].filter(Boolean).join(", "),
    o.country,
  ]
    .map((p) => (typeof p === "string" ? p.trim() : ""))
    .filter(Boolean);
  return parts.length ? parts.join("\n") : "—";
}

function leaveStatusLabel(s: LeaveRequestStatus): string {
  return s.replace(/_/g, " ").toLowerCase();
}

function Field({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="text-sm text-foreground">{value ?? "—"}</p>
    </div>
  );
}

export function ManagerReportProfileClient({ id }: { id: string }) {
  const { data, isLoading, error } = trpc.employees.byId.useQuery({ id });

  if (isLoading) {
    return <Skeleton className="h-96 w-full rounded-xl" />;
  }

  if (error || !data) {
    return (
      <Card>
        <CardBody className="pt-6 text-sm text-destructive">
          {error?.message ?? "Employee not found or not in your team."}
        </CardBody>
      </Card>
    );
  }

  const name = `${data.firstName} ${data.lastName}`;

  return (
    <div className="w-full min-w-0 space-y-6">
      <Link
        href="/manager/team"
        className={cn(
          buttonVariants({ variant: "ghost", size: "sm" }),
          "font-semibold -ml-2 inline-flex items-center gap-1"
        )}
      >
        <ArrowLeft className="h-4 w-4" />
        Back to team
      </Link>

      <Card>
        <CardHeader className="flex flex-row items-start gap-4 space-y-0">
          <Avatar className="h-16 w-16">
            <AvatarImage src={data.avatarUrl ?? undefined} />
            <AvatarFallback>{data.firstName[0]}{data.lastName[0]}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <h3 className="text-xl font-semibold leading-tight tracking-tight">{name}</h3>
            <p className="text-sm text-muted-foreground">{data.jobTitle}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge variant="secondary">{data.employeeCode}</Badge>
              <Badge variant="outline">{employeeStatusLabel(data.status)}</Badge>
            </div>
          </div>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <h3 className="text-base font-semibold leading-tight tracking-tight">Contact</h3>
        </CardHeader>
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <Field label="Work email" value={data.email} />
          <Field label="Personal email" value={data.personalEmail} />
          <Field label="Phone" value={data.phone} />
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h3 className="text-base font-semibold leading-tight tracking-tight">Employment</h3>
        </CardHeader>
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <Field label="Department" value={data.department.name} />
          <Field
            label="Manager"
            value={
              data.manager
                ? `${data.manager.firstName} ${data.manager.lastName}`
                : "—"
            }
          />
          <Field
            label="Employment type"
            value={employmentTypeLabel(data.employmentType)}
          />
          <Field
            label="Start date"
            value={format(data.startDate, "d MMMM yyyy")}
          />
          <Field
            label="Pay frequency"
            value={payFrequencyLabel(data.payFrequency)}
          />
          <Field label="Work location" value={data.workLocation.replace(/_/g, " ")} />
          <Field
            label="Hours per week"
            value={Number(data.hoursPerWeek).toString()}
          />
        </CardBody>
      </Card>

      <Card id="leave-history">
        <CardHeader>
          <h3 className="text-base font-semibold leading-tight tracking-tight">Leave history</h3>
          <p className="text-sm text-muted-foreground">
            Recent requests for this team member (newest first).
          </p>
        </CardHeader>
        <CardBody>
          {data.leaveRequests.length === 0 ? (
            <p className="text-sm text-muted-foreground">No leave records yet.</p>
          ) : (
            <div className="rounded-lg border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead>Dates</TableHead>
                    <TableHead className="text-right">Days</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.leaveRequests.map((lr) => (
                    <TableRow key={lr.id}>
                      <TableCell>
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{
                              backgroundColor: lr.leaveType.colorHex,
                            }}
                            aria-hidden
                          />
                          {lr.leaveType.name}
                        </span>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {format(lr.startDate, "d MMM yyyy")} –{" "}
                        {format(lr.endDate, "d MMM yyyy")}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {Number(lr.workingDays)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="capitalize">
                          {leaveStatusLabel(lr.status)}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h3 className="text-base font-semibold leading-tight tracking-tight">Personal</h3>
        </CardHeader>
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Date of birth"
            value={
              data.dateOfBirth
                ? format(data.dateOfBirth, "d MMMM yyyy")
                : "—"
            }
          />
          <Field label="Gender" value={data.gender} />
          <div className="sm:col-span-2">
            <Field
              label="Address"
              value={formatAddress(data.address)}
            />
          </div>
        </CardBody>
      </Card>

      <Separator />

      <p className="text-center text-xs text-muted-foreground">
        Read-only view. Sensitive fields are hidden from managers.
      </p>
    </div>
  );
}
