import { trpc } from "@/lib/trpc/react";

export function useCreateGoal() {
  return trpc.performance.createGoal.useMutation();
}
