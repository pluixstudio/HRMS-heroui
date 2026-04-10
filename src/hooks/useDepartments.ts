import { trpc } from "@/lib/trpc/react";

export function useDepartments() {
  return trpc.departments.list.useQuery();
}
