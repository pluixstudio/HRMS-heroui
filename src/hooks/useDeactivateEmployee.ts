import { trpc } from "@/lib/trpc/react";

export function useDeactivateEmployee() {
  const utils = trpc.useUtils();
  return trpc.employees.deactivate.useMutation({
    onSuccess: async (_, v) => {
      await utils.employees.list.invalidate();
      await utils.employees.byId.invalidate({ id: v.id });
      await utils.employees.getHistory.invalidate({ employeeId: v.id });
    },
  });
}

export function useTerminateEmployee() {
  const utils = trpc.useUtils();
  return trpc.employees.terminate.useMutation({
    onSuccess: async (_, v) => {
      await utils.employees.list.invalidate();
      await utils.employees.byId.invalidate({ id: v.id });
      await utils.employees.getHistory.invalidate({ employeeId: v.id });
    },
  });
}
