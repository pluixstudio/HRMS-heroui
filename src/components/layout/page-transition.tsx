"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export function PageTransition({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduce = useReducedMotion();
  /** Layout lives on a plain div so Framer Motion does not apply `height: revert` on the flex child of `<main>`. */
  const layoutClass = cn(className, "min-h-0");

  if (reduce) {
    return <div className={layoutClass}>{children}</div>;
  }

  return (
    <div className={layoutClass}>
      <motion.div
        className="flex min-h-0 w-full min-w-0 flex-1 flex-col"
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.15, ease: "easeOut" }}
      >
        {children}
      </motion.div>
    </div>
  );
}
