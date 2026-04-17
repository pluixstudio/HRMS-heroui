"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopBar } from "@/components/layout/TopBar";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { PageTransition } from "@/components/layout/page-transition";
import { PageWrapper } from "@/components/layout/PageWrapper";
import {
  PreviewRoleSync,
  RoleSwitcher,
} from "@/components/dev/RoleSwitcher";
import { SHELL_HORIZONTAL_PADDING } from "@/components/layout/shell-padding";

/**
 * Admin, manager, and employee portals share this shell: flex row (sidebar + column),
 * padded top bar and main (see SHELL_HORIZONTAL_PADDING).
 */
export function AdminManagerShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileNav, setMobileNav] = React.useState(false);

  React.useEffect(() => {
    setMobileNav(false);
  }, [pathname]);

  React.useEffect(() => {
    if (!mobileNav) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileNav(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileNav]);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[var(--portal-canvas,#F8FAFC)]">
      <Sidebar variant="desktop" />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar onOpenMobileNav={() => setMobileNav(true)} />

        <main
          id="main-content"
          tabIndex={-1}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto outline-none"
          style={{
            paddingLeft: SHELL_HORIZONTAL_PADDING,
            paddingRight: SHELL_HORIZONTAL_PADDING,
            paddingTop: "24px",
            paddingBottom: "52px",
          }}
        >
          <PageTransition className="flex min-h-0 w-full min-w-0 flex-1 flex-col">
            <PageWrapper>{children}</PageWrapper>
          </PageTransition>
        </main>
      </div>

      {mobileNav ? (
        <>
          <button
            type="button"
            aria-label="Close menu"
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px] md:hidden"
            onClick={() => setMobileNav(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 flex w-[min(100vw-3rem,280px)] flex-col border-r border-border bg-card shadow-2xl md:hidden">
            <Sidebar variant="drawer" onNavigate={() => setMobileNav(false)} />
          </aside>
        </>
      ) : null}

      <CommandPalette />

      <React.Suspense fallback={null}>
        <PreviewRoleSync />
        <RoleSwitcher />
      </React.Suspense>
    </div>
  );
}
