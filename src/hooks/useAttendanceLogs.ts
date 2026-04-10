import { trpc } from "@/lib/trpc/react";

export type AttendanceListInput = {
  dateFrom?: Date;
  dateTo?: Date;
  departmentId?: string;
  employeeSearch?: string;
  page: number;
  pageSize: number;
};

/** Spec: attendance.list */
export function useAttendanceLogs(input: AttendanceListInput) {
  return trpc.leave.listAttendance.useQuery({
    dateFrom: input.dateFrom,
    dateTo: input.dateTo,
    departmentId: input.departmentId,
    employeeSearch: input.employeeSearch || undefined,
    page: input.page,
    pageSize: input.pageSize,
  });
}
