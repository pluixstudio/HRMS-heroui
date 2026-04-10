import { trpc } from "@/lib/trpc/react";
import type { DocumentTemplateCategory } from "@prisma/client";

export function useTemplatesList(filters?: {
  search?: string;
  category?: DocumentTemplateCategory;
}) {
  return trpc.documents.listTemplates.useQuery(filters ?? {});
}

export function useTemplate(id: string | undefined) {
  return trpc.documents.getTemplate.useQuery(
    { id: id! },
    { enabled: Boolean(id) }
  );
}

export function useCreateTemplate() {
  return trpc.documents.createTemplate.useMutation();
}

export function useUpdateTemplate() {
  return trpc.documents.updateTemplate.useMutation();
}

export function useDeleteTemplate() {
  return trpc.documents.deleteTemplate.useMutation();
}

export function useDuplicateTemplate() {
  return trpc.documents.duplicateTemplate.useMutation();
}

/** @deprecated Use {@link useTemplatesList} */
export const useDocumentTemplates = useTemplatesList;

/** @deprecated Use {@link useTemplate} */
export const useDocumentTemplate = useTemplate;
