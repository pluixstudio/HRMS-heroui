import * as React from "react";

/**
 * Max-width column inside `AdminManagerShell` `<main>`.
 * Horizontal, top, and bottom padding are applied on `<main>` in the shell.
 */
export function PageWrapper({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-0 w-full min-w-0 flex-1 flex-col">
      {children}
    </div>
  );
}
