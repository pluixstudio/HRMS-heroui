"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { cn } from "@/lib/utils";
import type { AppRole } from "@/types/next-auth";
import {
  PREVIEW_ROLE_SESSION_STORAGE_KEY,
  ROLE_QUERY_PARAM,
  dispatchTabPreviewRoleChanged,
  parsePreviewRole,
} from "@/lib/preview-role";
import { useEffectivePreviewRole } from "@/hooks/use-effective-preview-role";

const ROLES: AppRole[] = ["admin", "manager", "employee"];

function label(role: AppRole) {
  return role.charAt(0).toUpperCase() + role.slice(1);
}

/**
 * If `?role=` or legacy `?preview=` is present, persist to sessionStorage and
 * strip the param so the URL is clean; PreviewRoleSync then re-applies `?role=`
 * from storage for server-side preview headers.
 */
export function PreviewRoleSync() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const qs = searchParams.toString();

  React.useLayoutEffect(() => {
    const urlRole =
      parsePreviewRole(searchParams.get(ROLE_QUERY_PARAM)) ??
      parsePreviewRole(searchParams.get("preview"));
    if (urlRole) {
      sessionStorage.setItem(PREVIEW_ROLE_SESSION_STORAGE_KEY, urlRole);
      dispatchTabPreviewRoleChanged();
      const next = new URLSearchParams(searchParams.toString());
      next.delete(ROLE_QUERY_PARAM);
      next.delete("preview");
      const tail = next.toString();
      router.replace(tail ? `${pathname}?${tail}` : pathname, { scroll: false });
      return;
    }

    const stored = parsePreviewRole(
      sessionStorage.getItem(PREVIEW_ROLE_SESSION_STORAGE_KEY)
    );
    if (!stored) return;

    const next = new URLSearchParams(searchParams.toString());
    next.delete("preview");
    next.set(ROLE_QUERY_PARAM, stored);
    const tail = next.toString();
    router.replace(tail ? `${pathname}?${tail}` : pathname, { scroll: false });
  }, [pathname, qs, router, searchParams]);

  return null;
}

export function RoleSwitcher() {
  const pathname = usePathname();
  const { status } = useSession();
  const searchParams = useSearchParams();
  const effective = useEffectivePreviewRole("employee");

  const hasRoleParam = searchParams.has(ROLE_QUERY_PARAM);
  const hasPreviewParam = searchParams.has("preview");
  const [persistedTab, setPersistedTab] = React.useState(false);

  React.useLayoutEffect(() => {
    setPersistedTab(
      Boolean(
        typeof window !== "undefined" &&
          parsePreviewRole(
            sessionStorage.getItem(PREVIEW_ROLE_SESSION_STORAGE_KEY)
          )
      )
    );
  }, [pathname, searchParams]);

  const visible =
    process.env.NODE_ENV !== "production" ||
    hasPreviewParam ||
    hasRoleParam ||
    persistedTab;

  if (!visible) return null;
  if (status === "unauthenticated") return null;

  const active = effective;

  function apply(role: AppRole) {
    sessionStorage.setItem(PREVIEW_ROLE_SESSION_STORAGE_KEY, role);
    dispatchTabPreviewRoleChanged();
    const u = new URL(window.location.href);
    u.searchParams.delete("preview");
    u.searchParams.set(ROLE_QUERY_PARAM, role);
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
