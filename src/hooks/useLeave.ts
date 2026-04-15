/**
 * Leave & time hooks — re-exports (see also granular files in this folder).
 */
export {
  useLeaveRequests,
  useLeaveRequestById,
  type LeaveRequestsListInput,
} from "@/hooks/useLeaveRequests";
export {
  useLeaveBalance,
  useLeaveBalanceByEmployee,
} from "@/hooks/useLeaveBalance";
export {
  useCalendarEvents,
  useMyCalendarEvents,
  type CalendarEventsInput,
  type MyCalendarEventsInput,
} from "@/hooks/useCalendarEvents";
export {
  useLeaveTypes,
  useLeaveTypesVisible,
  useLeaveTypeRequestCount,
} from "@/hooks/useLeaveTypes";
export { useAttendanceLogs, type AttendanceListInput } from "@/hooks/useAttendanceLogs";
export {
  useApproveLeaveRequest,
  useBulkApproveLeaveRequests,
} from "@/hooks/useApproveLeave";
export {
  useRejectLeaveRequest,
  useBulkRejectLeaveRequests,
} from "@/hooks/useRejectLeave";
export { useCreateLeaveRequest, useCancelLeaveRequest } from "@/hooks/useCreateLeaveRequest";

import { trpc } from "@/lib/trpc/react";

export function usePublicHolidays() {
  return trpc.leave.listPublicHolidays.useQuery();
}

export function useManagersForCalendarFilter() {
  return trpc.leave.listManagersForFilter.useQuery();
}
