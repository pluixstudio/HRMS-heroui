"use client";

import { Check, Minus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {Card, CardBody, CardHeader} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/layout/PageHeader";

type Cell = "yes" | "no" | "own" | "team";

const ROWS: { label: string; admin: Cell; manager: Cell; employee: Cell }[] = [
  {
    label: "View all employees",
    admin: "yes",
    manager: "team",
    employee: "own",
  },
  {
    label: "Edit employee profiles",
    admin: "yes",
    manager: "team",
    employee: "own",
  },
  { label: "View salary data", admin: "yes", manager: "no", employee: "no" },
  {
    label: "Approve leave requests",
    admin: "yes",
    manager: "team",
    employee: "no",
  },
  {
    label: "Generate documents",
    admin: "yes",
    manager: "no",
    employee: "no",
  },
  {
    label: "Access document templates",
    admin: "yes",
    manager: "no",
    employee: "no",
  },
  {
    label: "View performance reviews",
    admin: "yes",
    manager: "team",
    employee: "own",
  },
  {
    label: "Create job postings",
    admin: "yes",
    manager: "no",
    employee: "no",
  },
  {
    label: "Move candidates in pipeline",
    admin: "yes",
    manager: "yes",
    employee: "no",
  },
  { label: "Access settings", admin: "yes", manager: "no", employee: "no" },
  { label: "Export data", admin: "yes", manager: "no", employee: "no" },
  { label: "View analytics", admin: "yes", manager: "no", employee: "no" },
  {
    label: "Manage departments",
    admin: "yes",
    manager: "no",
    employee: "no",
  },
  {
    label: "Manage onboarding workflows",
    admin: "yes",
    manager: "no",
    employee: "no",
  },
];

function PermissionCell({ value }: { value: Cell }) {
  if (value === "yes") {
    return (
      <span className="inline-flex justify-center text-emerald-600" title="Yes">
        <Check className="size-4" strokeWidth={2.5} aria-hidden />
        <span className="sr-only">Allowed</span>
      </span>
    );
  }
  if (value === "no") {
    return (
      <span
        className="inline-flex justify-center text-gray-400"
        title="Not allowed"
      >
        <Minus className="size-4" aria-hidden />
        <span className="sr-only">Not allowed</span>
      </span>
    );
  }
  if (value === "own") {
    return (
      <Badge
        variant="outline"
        className="border-amber-200 bg-amber-50 px-2 py-0 text-[10px] font-medium text-amber-900"
      >
        Own only
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="border-green-200 bg-green-50 px-2 py-0 text-[10px] font-medium text-green-900"
    >
      Team only
    </Badge>
  );
}

export function RolesSettingsClient() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles"
        description="Who can access admin, manager, and employee areas."
      />

      <Card>
        <CardHeader>
          <h3 className="text-lg font-semibold leading-none tracking-tight">Role permissions</h3>
        </CardHeader>
        <CardBody className="overflow-x-auto p-0 sm:p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="min-w-[220px] text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Permission
                </TableHead>
                <TableHead className="w-24 text-center text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Admin
                </TableHead>
                <TableHead className="w-28 text-center text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Manager
                </TableHead>
                <TableHead className="w-28 text-center text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Employee
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ROWS.map((row) => (
                <TableRow key={row.label} className="hover:bg-gray-50/80">
                  <TableCell className="text-sm font-medium text-gray-900">
                    {row.label}
                  </TableCell>
                  <TableCell className="text-center">
                    <PermissionCell value={row.admin} />
                  </TableCell>
                  <TableCell className="text-center">
                    <PermissionCell value={row.manager} />
                  </TableCell>
                  <TableCell className="text-center">
                    <PermissionCell value={row.employee} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardBody>
      </Card>

      <p className="text-sm text-gray-500">
        Role assignments are managed per user. Contact your system administrator
        to change a user&apos;s role.
      </p>
    </div>
  );
}
