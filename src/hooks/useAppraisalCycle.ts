import { trpc } from "@/lib/trpc/react";

export function useAppraisalCycle(id: string | undefined) {
  return trpc.performance.getAppraisalCycleById.useQuery(
    { id: id! },
    { enabled: Boolean(id) }
  );
}
