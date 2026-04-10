import { trpc } from "@/lib/trpc/react";

export function useAddEmployeeDocument() {
  const utils = trpc.useUtils();
  return trpc.employees.addDocument.useMutation({
    onSuccess: async (_, v) => {
      await utils.employees.byId.invalidate({ id: v.employeeId });
    },
  });
}

export function useDeleteEmployeeDocument() {
  const utils = trpc.useUtils();
  return trpc.employees.deleteDocument.useMutation({
    onSuccess: async () => {
      await utils.employees.byId.invalidate();
    },
  });
}
