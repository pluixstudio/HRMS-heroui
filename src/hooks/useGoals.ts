import { trpc } from "@/lib/trpc/react";
import type { GoalStatus, GoalVisibility } from "@prisma/client";

export function useGoals(
  employeeId: string | undefined,
  filters?: { status?: GoalStatus; visibility?: GoalVisibility }
) {
  return trpc.performance.listGoals.useQuery(
    {
      employeeId: employeeId!,
      status: filters?.status,
      visibility: filters?.visibility,
    },
    { enabled: Boolean(employeeId) }
  );
}
