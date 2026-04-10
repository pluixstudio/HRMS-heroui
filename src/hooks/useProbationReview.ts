import { trpc } from "@/lib/trpc/react";

export function useProbationReview(id: string | undefined) {
  return trpc.performance.getReviewById.useQuery(
    { id: id! },
    { enabled: Boolean(id) }
  );
}

export function useSubmitManagerReview() {
  return trpc.performance.submitManagerReview.useMutation();
}
