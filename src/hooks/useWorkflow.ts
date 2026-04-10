import { trpc } from "@/lib/trpc/react";

export function useWorkflow(id: string | null) {
  return trpc.onboarding.workflows.byId.useQuery(
    { id: id! },
    { enabled: !!id }
  );
}
