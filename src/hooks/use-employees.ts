/**
 * Data fetching belongs here (TanStack Query + tRPC in Phase 2).
 * Named export only — no default export.
 */
export function useEmployees() {
  return {
    data: [] as const,
    isLoading: false,
    error: null as Error | null,
  };
}
