import { trpc } from "@/lib/trpc/react";

export function useWorkflows() {
  return trpc.onboarding.workflows.list.useQuery();
}
