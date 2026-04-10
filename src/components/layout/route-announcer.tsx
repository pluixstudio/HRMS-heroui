"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { titleForPath } from "@/lib/route-titles";

/**
 * Updates document.title and exposes a polite live region for route changes (SPA).
 */
export function RouteAnnouncer() {
  const pathname = usePathname();
  const title = titleForPath(pathname);

  React.useEffect(() => {
    document.title = `${title} · HRMS Core`;
  }, [title]);

  return (
    <div aria-live="polite" aria-atomic="true" className="sr-only">
      {title}
    </div>
  );
}
