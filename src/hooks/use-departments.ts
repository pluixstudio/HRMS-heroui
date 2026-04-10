export function useDepartments() {
  return {
    data: [] as const,
    isLoading: false,
    error: null as Error | null,
  };
}
