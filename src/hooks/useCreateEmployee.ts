import { trpc } from "@/lib/trpc/react";

export function useCreateEmployee() {
  const utils = trpc.useUtils();
  return trpc.employees.create.useMutation({
    onSuccess: async () => {
      await utils.employees.list.invalidate();
      await utils.employees.managersForSelect.invalidate();
    },
  });
}
