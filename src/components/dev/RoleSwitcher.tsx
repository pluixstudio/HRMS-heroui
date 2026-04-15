"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { cn } from "@/lib/utils";
import type { AppRole } from "@/types/next-auth";
import {
  PREVIEW_SESSION_STORAGE_KEY,
  parsePreviewRole,
} from "@/lib/preview-role";

const ROLES: AppRole[] = ["admin", "manager", "employee"];

function label(role: AppRole) {
  return role.charAt(0).toUpperCase() + role.slice(1);
}

/**
 * Re-applies `?preview=` from sessionStorage after in-app navigations so each
 * browser tab keeps its own role while sharing one HttpOnly cookie name.
 */
export function PreviewRoleSync() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const qs = searchParams.toString();

  React.useLayoutEffect(() => {
    const urlRole = parsePreviewRole(searchParams.get("preview"));
    if (urlRole) {
      sessionStorage.setItem(PREVIEW_SESSION_STORAGE_KEY, urlRole);
      return;
    }

    const stored = parsePreviewRole(
      sessionStorage.getItem(PREVIEW_SESSION_STORAGE_KEY)
    );
    if (!stored) return;

    const next = new URLSearchParams(searchParams.toString());
    next.set("preview", stored);
    const tail = next.toString();
    router.replace(tail ? `${pathname}?${tail}` : pathname, { scroll: false });
  }, [pathname, qs, router, searchParams]);

  return null;
}

export function RoleSwitcher() {
  const { data: session, status } = useSession();
  const searchParams = useSearchParams();

  const hasPreviewParam = searchParams.has("preview");

  const visible =
    process.env.NODE_ENV !== "production" || hasPreviewParam;

  if (!visible) return null;
  if (status === "unauthenticated") return null;

  const active = (session?.user?.role ?? "employee") as AppRole;

  function apply(role: AppRole) {
    sessionStorage.setItem(PREVIEW_SESSION_STORAGE_KEY, role);
    const u = new URL(window.location.href);
    u.searchParams.set("preview", role);
    window.location.assign(u.toString());
  }

  return (
    <div
      className={cn(
        "fixed bottom-4 right-4 z-50 flex items-center gap-1 rounded-lg border border-border",
        "bg-card/95 px-2 py-1.5 text-xs shadow-md backdrop-blur-sm"
      )}
      role="toolbar"
      aria-label="Preview role (development)"
    >
      <span className="px-1.5 text-muted-foreground">Preview</span>
      {ROLES.map((role) => (
        <button
          key={role}
          type="button"
          className={cn(
            "rounded px-2 py-0.5 font-medium transition-colors",
            active === role
              ? "bg-primary text-primary-foreground"
              : "hover:bg-muted"
          )}
          onClick={() => apply(role)}
        >
          {label(role)}
        </button>
      ))}
    </div>
  );
}
