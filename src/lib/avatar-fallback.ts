import { cn } from "@/lib/utils";

const PALETTE = [
  { bg: "bg-[#DBEAFE]", text: "text-[#1E40AF]" },
  { bg: "bg-[#D1FAE5]", text: "text-[#065F46]" },
  { bg: "bg-[#FEF3C7]", text: "text-[#92400E]" },
  { bg: "bg-[#E0E7FF]", text: "text-[#3730A3]" },
  { bg: "bg-[#FCE7F3]", text: "text-[#9D174D]" },
  { bg: "bg-[#CCFBF1]", text: "text-[#115E59]" },
  { bg: "bg-[#FEE2E2]", text: "text-[#991B1B]" },
  { bg: "bg-[#E5E7EB]", text: "text-[#374151]" },
] as const;

/** Deterministic avatar fallback colors from a stable seed (e.g. name or id). */
export function avatarFallbackClassName(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const idx = h % PALETTE.length;
  return cn(PALETTE[idx].bg, PALETTE[idx].text);
}
