import { trpc } from "@/lib/trpc/react";

export function useGenerateDocument() {
  return trpc.documents.createGeneratedDocument.useMutation();
}

/** @deprecated Use {@link useGenerateDocument} */
export const useCreateGeneratedDocument = useGenerateDocument;
