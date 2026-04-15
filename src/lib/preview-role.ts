import type { NextRequest } from "next/server";
import type { AppRole } from "@/types/next-auth";

/** HttpOnly cookie set by middleware when `?preview=` is valid (short-lived). */
export const PREVIEW_ROLE_COOKIE = "preview_role";

/** Request header injected by middleware for `auth()` / RSC (URL beats cookie). */
export const PREVIEW_ROLE_HEADER = "x-hrms-preview-role";

/**
 * Per-tab preview role in sessionStorage (not committed; client-only reads).
 * Prefer this key; `hrms_preview_role` is still read for backward compatibility.
 */
export const PREVIEW_ROLE_SESSION_STORAGE_KEY = "preview_role";

/** @deprecated Use PREVIEW_ROLE_SESSION_STORAGE_KEY */
export const PREVIEW_SESSION_STORAGE_KEY = "hrms_preview_role";

/** URL query for tab-isolated production preview (preferred over `preview`). */
export const ROLE_QUERY_PARAM = "role";

export const PREVIEW_SEED_EMAIL_BY_ROLE: Record<AppRole, string> = {
  admin: "admin@hrportal.com",
  manager: "manager@hrportal.com",
  employee: "employee@hrportal.com",
};

export const TAB_PREVIEW_ROLE_CHANGED_EVENT = "hrms-tab-preview-role-changed";

const VALID = new Set<AppRole>(["admin", "manager", "employee"]);

export function dispatchTabPreviewRoleChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(TAB_PREVIEW_ROLE_CHANGED_EVENT));
}

export function parsePreviewRole(
  value: string | null | undefined
): AppRole | null {
  if (!value) return null;
  const v = value.trim().toLowerCase() as AppRole;
  return VALID.has(v) ? v : null;
}

/**
 * Client-only: read per-tab preview role from sessionStorage.
 * Safe to import from client components; returns null on the server.
 */
export function readTabPreviewRoleFromSessionStorage(): AppRole | null {
  if (typeof window === "undefined") return null;
  return (
    parsePreviewRole(
      window.sessionStorage.getItem(PREVIEW_ROLE_SESSION_STORAGE_KEY)
    ) ??
    parsePreviewRole(
      window.sessionStorage.getItem(PREVIEW_SESSION_STORAGE_KEY)
    )
  );
}

/** URL `?preview=` or `?role=` wins over short-lived `preview_role` cookie. */
export function effectivePreviewRoleFromRequest(
  request: NextRequest
): AppRole | null {
  return (
    parsePreviewRole(request.nextUrl.searchParams.get("preview")) ??
    parsePreviewRole(request.nextUrl.searchParams.get(ROLE_QUERY_PARAM)) ??
    parsePreviewRole(request.cookies.get(PREVIEW_ROLE_COOKIE)?.value)
  );
}
