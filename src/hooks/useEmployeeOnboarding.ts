import { trpc } from "@/lib/trpc/react";

export function useEmployeeOnboarding() {
  return trpc.onboarding.employeeOnboarding.me.useQuery();
}
