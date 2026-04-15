"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import type { AppRole } from "@/types/next-auth";
import {
  PREVIEW_ROLE_SESSION_STORAGE_KEY,
  PREVIEW_SESSION_STORAGE_KEY,
  TAB_PREVIEW_ROLE_CHANGED_EVENT,
  readTabPreviewRoleFromSessionStorage,
} from "@/lib/preview-role";

/**
 * Per-tab preview role from sessionStorage wins over the real session role
 * (used with `?role=` + PreviewRoleSync on production).
 */
export function useEffectivePreviewRole(fallback: AppRole = "employee"): AppRole {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [tabRole, setTabRole] = React.useState<AppRole | null>(null);

  React.useLayoutEffect(() => {
    const sync = () => setTabRole(readTabPreviewRoleFromSessionStorage());

    sync();
    const onStorage = (e: StorageEvent) => {
      if (
        e.key === PREVIEW_ROLE_SESSION_STORAGE_KEY ||
        e.key === PREVIEW_SESSION_STORAGE_KEY ||
        e.key === null
      ) {
        sync();
      }
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(TAB_PREVIEW_ROLE_CHANGED_EVENT, sync);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(TAB_PREVIEW_ROLE_CHANGED_EVENT, sync);
    };
  }, [pathname, status, session?.user?.role]);

  const sessionRole = (session?.user?.role ?? fallback) as AppRole;
  return tabRole ?? sessionRole;
}
