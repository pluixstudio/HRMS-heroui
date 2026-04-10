import { trpc } from "@/lib/trpc/react";
import type { LeaveRequestStatus } from "@prisma/client";

export type LeaveRequestsListInput = {
  status?: LeaveRequestStatus;
  dateFrom?: Date;
  dateTo?: Date;
  departmentId?: string;
  leaveTypeId?: string;
  employeeSearch?: string;
  page: number;
  pageSize: number;
};

/** Maps to leave.listLeaveRequests (spec: leaveRequests.list). */
export function useLeaveRequests(input: LeaveRequestsListInput) {
  return trpc.leave.listLeaveRequests.useQuery({
    status: input.status,
    dateFrom: input.dateFrom,
    dateTo: input.dateTo,
    departmentId: input.departmentId,
    leaveTypeId: input.leaveTypeId,
    employeeSearch: input.employeeSearch || undefined,
    page: input.page,
    pageSize: input.pageSize,
  });
}

export function useLeaveRequestById(id: string | undefined) {
  return trpc.leave.getLeaveRequestById.useQuery(
    { id: id! },
    { enabled: Boolean(id) }
  );
}
