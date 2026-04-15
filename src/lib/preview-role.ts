import type { NextRequest } from "next/server";
import type { AppRole } from "@/types/next-auth";

/** HttpOnly cookie set by middleware when `?preview=` is valid (short-lived). */
export const PREVIEW_ROLE_COOKIE = "preview_role";

/** Request header injected by middleware for `auth()` / RSC (URL beats cookie). */
export const PREVIEW_ROLE_HEADER = "x-hrms-preview-role";

/** Per-tab preferred preview role; keeps tabs independent from shared cookies. */
export const PREVIEW_SESSION_STORAGE_KEY = "hrms_preview_role";

const VALID = new Set<AppRole>(["admin", "manager", "employee"]);

export function parsePreviewRole(
  value: string | null | undefined
): AppRole | null {
  if (!value) return null;
  const v = value.trim().toLowerCase() as AppRole;
  return VALID.has(v) ? v : null;
}

/** URL `?preview=` wins over short-lived `preview_role` cookie (shared across tabs). */
export function effectivePreviewRoleFromRequest(
  request: NextRequest
): AppRole | null {
  return (
    parsePreviewRole(request.nextUrl.searchParams.get("preview")) ??
    parsePreviewRole(request.cookies.get(PREVIEW_ROLE_COOKIE)?.value)
  );
}
