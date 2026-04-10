"use client";

import { PortalDataProvider } from "@/context/portal-data-context";
import { SidebarProvider } from "@/context/sidebar-context";
import { SearchMenuProvider } from "@/context/search-menu-context";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PortalShell } from "@/components/portal/portal-shell";

export function PortalAppLayout({ children }: { children: React.ReactNode }) {
  return (
    <PortalDataProvider>
      <SidebarProvider>
        <SearchMenuProvider>
          <TooltipProvider delayDuration={200}>
            <PortalShell>{children}</PortalShell>
          </TooltipProvider>
        </SearchMenuProvider>
      </SidebarProvider>
    </PortalDataProvider>
  );
}
