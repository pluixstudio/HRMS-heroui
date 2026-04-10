import { trpc } from "@/lib/trpc/react";

export function useEmployee(id: string | undefined) {
  return trpc.employees.byId.useQuery(
    { id: id! },
    { enabled: Boolean(id) }
  );
}
