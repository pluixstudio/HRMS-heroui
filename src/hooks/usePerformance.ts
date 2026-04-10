import { trpc } from "@/lib/trpc/react";

export function useMyPerformance() {
  return trpc.performance.myPerformance.useQuery();
}

export function useProbationMilestones() {
  return trpc.performance.listProbationMilestones.useQuery();
}

export function useAppraisalCycles() {
  return trpc.performance.listAppraisalCycles.useQuery();
}

export function useGoals(employeeId: string) {
  return trpc.performance.listGoals.useQuery(
    { employeeId },
    { enabled: !!employeeId }
  );
}
