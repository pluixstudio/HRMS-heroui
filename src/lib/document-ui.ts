import type {
  DocumentFileFormat,
  DocumentTemplateCategory,
  SignatureStatus,
} from "@prisma/client";
import type { BadgeStatus } from "@/components/ui/badge";

export function docCategoryLabel(c: DocumentTemplateCategory): string {
  return c
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (x) => x.toUpperCase());
}

export function docFormatLabel(f: DocumentFileFormat): string {
  switch (f) {
    case "PDF":
      return "PDF";
    case "DOCX":
      return "Word (DOCX)";
    default:
      return f;
  }
}

export function signatureStatusBadge(s: SignatureStatus): BadgeStatus {
  switch (s) {
    case "NONE":
      return "draft";
    case "PENDING":
      return "pending";
    case "SIGNED":
      return "signed";
    case "VOIDED":
      return "rejected";
    case "EXPIRED":
      return "overdue";
    default:
      return "draft";
  }
}

export function signatureStatusLabel(s: SignatureStatus): string {
  switch (s) {
    case "NONE":
      return "None";
    case "PENDING":
      return "Awaiting signature";
    case "SIGNED":
      return "Signed";
    case "VOIDED":
      return "Voided";
    case "EXPIRED":
      return "Expired";
    default:
      return s;
  }
}
