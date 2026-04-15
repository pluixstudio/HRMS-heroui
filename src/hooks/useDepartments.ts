import { trpc } from "@/lib/trpc/react";

export function useDepartments(options?: { enabled?: boolean }) {
  return trpc.departments.list.useQuery(undefined, {
    enabled: options?.enabled ?? true,
  });
}
