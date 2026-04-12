import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Tailwind Preflight sets `svg { display: block }`, which stacks Lucide icons
 * above adjacent inline content. Use on wrappers that place icons beside inputs,
 * selects, or command fields (same idea as Button’s `[&_svg]` overrides).
 */
export const formControlIconSvg =
  "[&_svg]:inline-block [&_svg]:shrink-0 [&_svg]:align-middle";
