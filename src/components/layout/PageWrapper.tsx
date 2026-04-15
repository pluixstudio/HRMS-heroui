import * as React from "react";

/**
 * Max-width column inside `AdminManagerShell` `<main>`.
 * Horizontal / top padding on `<main>`; bottom padding `0` so page footers can align to the shell bottom.
 */
export function PageWrapper({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-0 w-full min-w-0 flex-1 flex-col">
      {children}
    </div>
  );
}
