import { trpc } from "@/lib/trpc/react";
import type { SignatureStatus } from "@prisma/client";

export function useGeneratedDocumentsList(filters?: {
  search?: string;
  signatureStatus?: SignatureStatus;
  employeeId?: string;
  dateFrom?: Date;
  dateTo?: Date;
  page?: number;
  pageSize?: number;
}) {
  return trpc.documents.listGeneratedDocuments.useQuery(filters ?? {});
}

export function useGeneratedDocument(id: string | undefined) {
  return trpc.documents.getGeneratedDocument.useQuery(
    { id: id! },
    { enabled: Boolean(id) }
  );
}

export function useVoidDocument() {
  return trpc.documents.voidDocument.useMutation();
}

export function useResendDocument() {
  return trpc.documents.resendDocument.useMutation();
}

/** @deprecated Use {@link useGeneratedDocumentsList} */
export function useGeneratedDocuments(filters: {
  signatureStatus?: SignatureStatus;
  employeeId?: string;
  dateFrom?: Date;
  dateTo?: Date;
}) {
  return useGeneratedDocumentsList({ ...filters, page: 1, pageSize: 200 });
}

export {
  useTemplatesList,
  useTemplate,
  useCreateTemplate,
  useUpdateTemplate,
  useDeleteTemplate,
  useDuplicateTemplate,
  useDocumentTemplates,
  useDocumentTemplate,
} from "@/hooks/useTemplates";

export {
  useGenerateDocument,
  useCreateGeneratedDocument,
} from "@/hooks/useGenerateDocument";

export {
  useResolvedPlaceholders,
  useResolvedPlaceholders as useResolveForEmployee,
} from "@/hooks/useResolvedPlaceholders";
