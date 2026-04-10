import { trpc } from "@/lib/trpc/react";

export function useUpdateApplicationStage() {
  return trpc.recruitment.updateApplicationStage.useMutation();
}

export function useRejectApplication() {
  return trpc.recruitment.rejectApplication.useMutation();
}
