import { trpc } from "@/lib/trpc/react";

export function useProbationReviews(filters?: {
  departmentId?: string;
  search?: string;
}) {
  return trpc.performance.listProbationMilestones.useQuery(filters ?? {});
}

export function useSyncProbationReviews() {
  return trpc.performance.syncAllProbationReviews.useMutation();
}
