import { trpc } from "@/lib/trpc/react";

export function useSubmitEmployeeReview() {
  return trpc.performance.submitEmployeeReview.useMutation();
}
