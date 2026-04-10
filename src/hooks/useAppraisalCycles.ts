import { trpc } from "@/lib/trpc/react";

export function useAppraisalCycles() {
  return trpc.performance.listAppraisalCycles.useQuery();
}

export function useCreateAppraisalCycle() {
  return trpc.performance.createAppraisalCycle.useMutation();
}

export function useLaunchAppraisalCycle() {
  return trpc.performance.launchAppraisalCycle.useMutation();
}

export function useCloseAppraisalCycle() {
  return trpc.performance.closeAppraisalCycle.useMutation();
}

export function useDeleteAppraisalCycle() {
  return trpc.performance.deleteAppraisalCycle.useMutation();
}

export function useRemindAppraisalCycle() {
  return trpc.performance.remindAppraisalCycleIncomplete.useMutation();
}
