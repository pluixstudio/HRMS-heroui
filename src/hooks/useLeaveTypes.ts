import { trpc } from "@/lib/trpc/react";

/** Admin settings + calendar filters (spec: leaveTypes.list). */
export function useLeaveTypes() {
  return trpc.leave.listLeaveTypesAdmin.useQuery();
}

export function useLeaveTypesVisible() {
  return trpc.leave.listLeaveTypesEmployee.useQuery();
}

export function useLeaveTypeRequestCount(leaveTypeId: string | undefined) {
  return trpc.leave.countLeaveRequestsForLeaveType.useQuery(
    { leaveTypeId: leaveTypeId! },
    { enabled: Boolean(leaveTypeId) }
  );
}
