import * as React from "react";

/**
 * Max-width column inside `AdminManagerShell` `<main>`.
 * Page padding is only on `<main>` (`style={{ padding: "24px 100px" }}`).
 */
export function PageWrapper({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full min-w-0 max-w-screen-xl">
      {children}
    </div>
  );
}
