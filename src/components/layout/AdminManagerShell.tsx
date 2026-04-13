"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopBar } from "@/components/layout/TopBar";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { PageTransition } from "@/components/layout/page-transition";
import { useSidebar } from "@/context/sidebar-context";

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
    <div className="min-h-screen bg-[var(--portal-canvas,#F8FAFC)]">
      <Sidebar variant="desktop" />

      <div
        className={cn(
          "flex min-h-screen flex-col",
          collapsed ? "md:ml-16" : "md:ml-56"
        )}
      >
        <TopBar onOpenMobileNav={() => setMobileNav(true)} />
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 overflow-auto px-8 py-8 outline-none"
        >
          <div className="mx-auto w-full max-w-screen-2xl">
            <PageTransition>{children}</PageTransition>
          </div>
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
    </div>
  );
}
