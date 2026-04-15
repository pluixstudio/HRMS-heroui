import { trpc } from "@/lib/trpc/react";

/** Admin settings + calendar filters (spec: leaveTypes.list). */
export function useLeaveTypes(options?: { enabled?: boolean }) {
  return trpc.leave.listLeaveTypesAdmin.useQuery(undefined, {
    enabled: options?.enabled ?? true,
  });
}

export function useLeaveTypesVisible(options?: { enabled?: boolean }) {
  return trpc.leave.listLeaveTypesEmployee.useQuery(undefined, {
    enabled: options?.enabled ?? true,
  });
}

export function useLeaveTypeRequestCount(leaveTypeId: string | undefined) {
  return trpc.leave.countLeaveRequestsForLeaveType.useQuery(
    { leaveTypeId: leaveTypeId! },
    { enabled: Boolean(leaveTypeId) }
  );
}
