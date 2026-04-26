"use client";

import type { ReactNode } from "react";

/**
 * HeroUI v3 does not ship a root provider. This component preserves the app
 * tree shape expected by the migration guide for later steps.
 */
export function HeroUIProvider({ children }: { children: ReactNode }) {
  return children;
}
