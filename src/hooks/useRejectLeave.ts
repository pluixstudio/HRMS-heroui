import { trpc } from "@/lib/trpc/react";

export function useRejectLeaveRequest() {
  return trpc.leave.rejectLeaveRequest.useMutation();
}

export function useBulkRejectLeaveRequests() {
  return trpc.leave.bulkRejectLeaveRequests.useMutation();
}
