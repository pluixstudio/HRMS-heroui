"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

type PageHeaderProps = {
  title: string;
  description?: string;
  children?: React.ReactNode;
  className?: string;
};

export function PageHeader({
  title,
  description,
  children,
  className,
}: PageHeaderProps) {
  return (
    <motion.div
      className={cn(
        "mb-8 flex flex-col gap-5 border-b border-border/60 pb-8 sm:flex-row sm:items-start sm:justify-between",
        className
      )}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="min-w-0 space-y-2">
        <div className="flex items-center gap-2">
          <span className="h-1 w-1 rounded-full bg-primary/80" aria-hidden />
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            Fíric
          </p>
        </div>
        <h1 className="text-balance text-2xl font-bold tracking-tight text-foreground [color:var(--color-foreground)]">
          {title}
        </h1>
        {description && (
          <p className="mt-0.5 max-w-2xl text-pretty text-sm font-normal text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {children && (
        <div className="flex shrink-0 flex-col gap-2 sm:items-end">{children}</div>
      )}
    </motion.div>
  );
}
