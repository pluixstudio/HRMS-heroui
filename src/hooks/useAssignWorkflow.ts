import { trpc } from "@/lib/trpc/react";

export function useAssignWorkflow() {
  const utils = trpc.useUtils();
  return trpc.onboarding.employeeOnboarding.assignWorkflow.useMutation({
    onSuccess: () => {
      void utils.onboarding.invalidate();
    },
  });
}
