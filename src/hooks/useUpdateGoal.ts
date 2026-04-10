import { trpc } from "@/lib/trpc/react";

export function useUpdateGoal() {
  return trpc.performance.updateGoal.useMutation();
}

export function useDeleteGoal() {
  return trpc.performance.deleteGoal.useMutation();
}
