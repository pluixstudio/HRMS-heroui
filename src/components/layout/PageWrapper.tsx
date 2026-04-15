import * as React from "react";

/**
 * Constrains portal page content width and padding for admin, manager, and
 * employee shells (`AdminManagerShell`).
 */
export function PageWrapper({ children }: { children: React.ReactNode }) {
  return (
    <div className="max-w-screen-xl mx-auto px-6 py-6 w-full">
      {children}
    </div>
  );
}
