import { trpc } from "@/lib/trpc/react";

/**
 * Resolves template placeholder keys from employee HR data (admin: salary included).
 */
export function useResolvedPlaceholders(
  employeeId: string | undefined,
  placeholderKeys: string[]
) {
  return trpc.documents.resolveForEmployee.useQuery(
    { employeeId: employeeId!, placeholderKeys },
    { enabled: Boolean(employeeId) && placeholderKeys.length > 0 }
  );
}
