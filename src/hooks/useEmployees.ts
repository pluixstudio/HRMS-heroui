import { trpc } from "@/lib/trpc/react";
import type { EmploymentType, EmployeeStatus } from "@prisma/client";

export type EmployeeListFilters = {
  search?: string;
  departmentId?: string;
  employmentType?: EmploymentType;
  status?: EmployeeStatus;
  page: number;
  pageSize: number;
};

export function useEmployees(filters: EmployeeListFilters) {
  return trpc.employees.list.useQuery({
    search: filters.search || undefined,
    departmentId: filters.departmentId,
    employmentType: filters.employmentType,
    status: filters.status,
    page: filters.page,
    pageSize: filters.pageSize,
  });
}
