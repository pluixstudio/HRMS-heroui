"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopBar } from "@/components/layout/TopBar";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { PageTransition } from "@/components/layout/page-transition";
import { PageWrapper } from "@/components/layout/PageWrapper";
import { useSidebar } from "@/context/sidebar-context";
import {
  PreviewRoleSync,
  RoleSwitcher,
} from "@/components/dev/RoleSwitcher";

export function AdminManagerShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const { collapsed } = useSidebar();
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
    <div className="min-h-screen min-w-0 overflow-x-hidden bg-[var(--portal-canvas,#F8FAFC)]">
      <Sidebar variant="desktop" />

      <div
        className={cn(
          "flex min-h-screen w-full min-w-0 flex-col overflow-x-hidden",
          collapsed ? "md:ml-16" : "md:ml-56"
        )}
      >
        <TopBar onOpenMobileNav={() => setMobileNav(true)} />
        <main
          id="main-content"
          tabIndex={-1}
          className="min-w-0 w-full flex-1 overflow-y-auto overflow-x-hidden outline-none"
          style={{ padding: "24px 100px" }}
        >
          <PageTransition className="min-w-0 w-full">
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
