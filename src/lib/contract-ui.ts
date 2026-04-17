import { cn } from "@/lib/utils";

export const CONTRACT_TYPE_LABEL: Record<string, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  fixed_term: "Fixed term",
  contractor: "Contractor",
};

export const CONTRACT_STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  sent: "Sent",
  partially_signed: "Partially signed",
  signed: "Signed",
};

export const CONTRACT_NEXT_STATUS: Record<string, string | undefined> = {
  draft: "sent",
  sent: "partially_signed",
  partially_signed: "signed",
};

export function contractStatusBadgeClass(status: string): string {
  switch (status) {
    case "signed":
      return "border-emerald-200 bg-emerald-50 text-emerald-900";
    case "partially_signed":
      return "border-amber-200 bg-amber-50 text-amber-900";
    case "sent":
      return "border-green-200 bg-green-50 text-green-900";
    default:
      return "border-gray-200 bg-gray-50 text-gray-800";
  }
}

export function contractStatusBadgeCn(status: string): string {
  return cn("text-xs font-medium", contractStatusBadgeClass(status));
}
