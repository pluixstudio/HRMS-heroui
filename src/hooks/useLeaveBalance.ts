import { trpc } from "@/lib/trpc/react";

/** Logged-in employee balances + holiday keys (spec: leaveBalance for portal). */
export function useLeaveBalance() {
  return trpc.leave.getMyLeaveBalance.useQuery();
}

/** Admin: balances for any employee (spec: leaveBalance.byEmployee). */
export function useLeaveBalanceByEmployee(employeeId: string | undefined) {
  return trpc.leave.getLeaveBalanceByEmployee.useQuery(
    { employeeId: employeeId! },
    { enabled: Boolean(employeeId) }
  );
}
