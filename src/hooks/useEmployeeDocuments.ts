import { trpc } from "@/lib/trpc/react";

export function useAddEmployeeDocument() {
  const utils = trpc.useUtils();
  return trpc.employeeDocuments.upload.useMutation({
    onSuccess: async (_, input) => {
      await utils.employeeDocuments.list.invalidate({
        employeeId: input.employeeId,
      });
    },
  });
}

export function useDeleteEmployeeDocument() {
  const utils = trpc.useUtils();
  return trpc.employeeDocuments.delete.useMutation({
    onSuccess: async (data) => {
      await utils.employeeDocuments.list.invalidate({
        employeeId: data.employeeId,
      });
    },
  });
}
