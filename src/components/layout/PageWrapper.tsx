import * as React from "react";

/**
 * Max-width column inside `AdminManagerShell` `<main>`.
 * Page padding is only on `<main>` (inline `paddingLeft` / `paddingRight` 100px, vertical 24px).
 */
export function PageWrapper({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full min-w-0 max-w-screen-xl">
      {children}
    </div>
  );
}
