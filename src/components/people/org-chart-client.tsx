"use client";

import * as React from "react";
import Link from "next/link";
import { Minus, Plus } from "lucide-react";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@/server/routers/_root";
import { trpc } from "@/lib/trpc/react";
import { useDepartments } from "@/hooks/useDepartments";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";

type OrgEmp = inferRouterOutputs<AppRouter>["employees"]["orgChartFlat"][number];

function sortOrgEmps(arr: OrgEmp[]) {
  return [...arr].sort((a, b) => {
    const ln = a.lastName.localeCompare(b.lastName);
    if (ln !== 0) return ln;
    return a.firstName.localeCompare(b.firstName);
  });
}

function OrgNode({
  node,
  byManager,
}: {
  node: OrgEmp;
  byManager: Map<string, OrgEmp[]>;
}) {
  const children = byManager.get(node.id) ?? [];
  const initials = `${node.firstName[0] ?? ""}${node.lastName[0] ?? ""}`.toUpperCase();

  return (
    <div className="flex flex-col items-center">
      <Link
        href={`/people/employees/${node.id}`}
        className="flex min-w-[180px] max-w-[220px] items-center gap-3 rounded-xl border border-gray-200 bg-white p-3 shadow-sm transition-shadow hover:shadow-md"
      >
        <Avatar className="h-9 w-9 shrink-0">
          <AvatarImage src={node.avatarUrl ?? undefined} alt="" />
          <AvatarFallback className="text-xs">{initials}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 text-left">
          <p className="truncate text-sm font-medium text-gray-900">
            {node.firstName} {node.lastName}
          </p>
          <p className="truncate text-xs text-gray-500">
            {node.jobTitle?.trim() || "—"}
          </p>
        </div>
      </Link>
      {children.length > 0 ? (
        <div className="relative mt-6 flex flex-wrap justify-center gap-x-8 gap-y-10 pt-2">
          <div
            className="absolute left-1/2 top-0 h-6 w-px -translate-x-1/2 bg-gray-200"
            aria-hidden
          />
          {children.map((c) => (
            <div key={c.id} className="relative flex flex-col items-center pt-6">
              <div
                className="absolute left-1/2 top-0 h-6 w-px -translate-x-1/2 bg-gray-200"
                aria-hidden
              />
              <OrgNode node={c} byManager={byManager} />
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function OrgChartClient() {
  const [dept, setDept] = React.useState<string>("all");
  const [zoom, setZoom] = React.useState(1);
  const { data: departments } = useDepartments();
  const { data: rows, isLoading } = trpc.employees.orgChartFlat.useQuery(
    dept === "all" ? undefined : { departmentId: dept }
  );

  const byManager = React.useMemo(() => {
    const m = new Map<string, OrgEmp[]>();
    if (!rows) return m;
    for (const e of rows) {
      const mid = e.managerId;
      if (mid == null) continue;
      if (!m.has(mid)) m.set(mid, []);
      m.get(mid)!.push(e);
    }
    for (const arr of m.values()) {
      arr.sort((a, b) => {
        const ln = a.lastName.localeCompare(b.lastName);
        if (ln !== 0) return ln;
        return a.firstName.localeCompare(b.firstName);
      });
    }
    return m;
  }, [rows]);

  /** Roots: no manager, or manager is outside the current result set (e.g. department filter). */
  const roots = React.useMemo(() => {
    if (!rows?.length) return [];
    const idSet = new Set(rows.map((r) => r.id));
    return sortOrgEmps(
      rows.filter(
        (e) => e.managerId == null || !idSet.has(e.managerId)
      )
    );
  }, [rows]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Org chart"
        description="Reporting lines and department structure."
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-gray-500">Department</span>
          <Select value={dept} onValueChange={setDept}>
            <SelectTrigger className="h-9 w-56">
              <SelectValue placeholder="All departments" />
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
        <div className="flex items-center gap-1 rounded-lg border border-gray-200 bg-white p-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={() => setZoom((z) => Math.max(0.5, Math.round((z - 0.1) * 100) / 100))}
            aria-label="Zoom out"
          >
            <Minus className="h-4 w-4" aria-hidden />
          </Button>
          <span className="min-w-[3rem] text-center text-xs tabular-nums text-gray-500">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={() => setZoom((z) => Math.min(2, Math.round((z + 0.1) * 100) / 100))}
            aria-label="Zoom in"
          >
            <Plus className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-96 w-full rounded-xl" />
      ) : !rows?.length ? (
        <p className="rounded-xl border border-dashed border-gray-200 bg-gray-50/80 p-8 text-center text-sm text-gray-500">
          No org structure yet. Add employees and assign managers to see the
          chart.
        </p>
      ) : (
        <div
          className="overflow-x-auto rounded-xl border border-gray-200 bg-white p-6 sm:p-8"
          style={{ zoom }}
        >
          <div className="flex min-w-max justify-center">
            {roots.length === 0 ? (
              <p className="max-w-md text-center text-sm text-gray-500">
                No root nodes (everyone has a manager in this view). Assign at
                least one active employee with no manager, or change the
                department filter.
              </p>
            ) : (
              <div className="flex flex-wrap justify-center gap-12">
                {roots.map((r) => (
                  <OrgNode key={r.id} node={r} byManager={byManager} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
