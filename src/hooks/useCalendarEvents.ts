import { trpc } from "@/lib/trpc/react";

export type CalendarEventsInput = {
  rangeStart: Date;
  rangeEnd: Date;
  departmentId?: string;
  managerId?: string;
  leaveTypeId?: string;
  leaveTypeIds?: string[];
};

/** Spec: calendar.events */
export function useCalendarEvents(
  input: CalendarEventsInput,
  options?: { enabled?: boolean }
) {
  return trpc.leave.calendarEvents.useQuery(
    {
      rangeStart: input.rangeStart,
      rangeEnd: input.rangeEnd,
      departmentId: input.departmentId,
      managerId: input.managerId,
      leaveTypeId: input.leaveTypeId,
      leaveTypeIds: input.leaveTypeIds,
    },
    { enabled: options?.enabled ?? true }
  );
}
