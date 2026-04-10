import { trpc } from "@/lib/trpc/react";

/** Spec: leaveRequests.create (employee self-service). */
export function useCreateLeaveRequest() {
  return trpc.leave.createMyLeaveRequest.useMutation();
}

export function useCancelLeaveRequest() {
  return trpc.leave.cancelMyLeaveRequest.useMutation();
}
