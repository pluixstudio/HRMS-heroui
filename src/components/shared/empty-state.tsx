"use client";

import { motion } from "framer-motion";
import { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
};

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel = "Get started",
  onAction,
  className,
}: EmptyStateProps) {
  return (
    <motion.div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-dashed border-border/80 bg-gradient-to-b from-muted/40 via-card to-card px-6 py-16 text-center shadow-sm sm:px-10",
        className
      )}
      initial={{ opacity: 0, scale: 0.985 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
    >
      <div
        className="pointer-events-none absolute -right-20 -top-20 h-40 w-40 rounded-full bg-primary/[0.07] blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -bottom-16 -left-16 h-36 w-36 rounded-full bg-primary/[0.05] blur-3xl"
        aria-hidden
      />
      <motion.div
        className="relative mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-background shadow-md ring-1 ring-border"
        initial={{ scale: 0.85, rotate: -6 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 22 }}
      >
        <Icon className="h-7 w-7 text-muted-foreground" />
      </motion.div>
      <h3 className="relative text-lg font-semibold tracking-tight">{title}</h3>
      <p className="relative mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        {description}
      </p>
      {onAction && (
        <motion.div
          className="relative mt-7"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12 }}
        >
          <Button size="lg" className="rounded-xl px-8 shadow-sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </motion.div>
      )}
    </motion.div>
  );
}
