import { trpc } from "@/lib/trpc/react";

export function useUpdateEmployee() {
  const utils = trpc.useUtils();
  return trpc.employees.update.useMutation({
    onSuccess: async (_, v) => {
      await utils.employees.list.invalidate();
      await utils.employees.byId.invalidate({ id: v.id });
      await utils.employees.getHistory.invalidate({ employeeId: v.id });
    },
  });
}
