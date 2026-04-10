import { trpc } from "@/lib/trpc/react";

export function useCompleteTask() {
  const utils = trpc.useUtils();
  return trpc.onboarding.employeeOnboarding.completeTask.useMutation({
    onSuccess: () => {
      void utils.onboarding.employeeOnboarding.me.invalidate();
    },
  });
}
