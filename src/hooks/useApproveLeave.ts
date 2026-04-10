import { trpc } from "@/lib/trpc/react";

export function useApproveLeaveRequest() {
  return trpc.leave.approveLeaveRequest.useMutation();
}

export function useBulkApproveLeaveRequests() {
  return trpc.leave.bulkApproveLeaveRequests.useMutation();
}
