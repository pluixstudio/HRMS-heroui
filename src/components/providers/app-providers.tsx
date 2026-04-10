"use client";

import * as React from "react";
import { SessionProvider } from "next-auth/react";
import { SidebarProvider } from "@/context/sidebar-context";
import { SearchMenuProvider } from "@/context/search-menu-context";
import { TooltipProvider } from "@/components/ui/tooltip";
import { TRPCProvider } from "@/components/providers/trpc-provider";
import { RouteAnnouncer } from "@/components/layout/route-announcer";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <TRPCProvider>
        <SidebarProvider>
          <SearchMenuProvider>
            <TooltipProvider delayDuration={200}>
              {children}
              <RouteAnnouncer />
            </TooltipProvider>
          </SearchMenuProvider>
        </SidebarProvider>
      </TRPCProvider>
    </SessionProvider>
  );
}
