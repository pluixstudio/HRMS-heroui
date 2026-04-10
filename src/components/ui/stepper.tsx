"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type StepperStep = {
  id: string;
  label: string;
};

export type StepperProps = {
  steps: StepperStep[];
  currentIndex: number;
  className?: string;
};

export function Stepper({ steps, currentIndex, className }: StepperProps) {
  return (
    <nav aria-label="Progress" className={cn("w-full", className)}>
      <ol className="flex flex-wrap items-center gap-2">
        {steps.map((step, index) => {
          const complete = index < currentIndex;
          const current = index === currentIndex;
          return (
            <li key={step.id} className="flex items-center gap-2">
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-medium transition-colors",
                  complete &&
                    "border-[#1E40AF] bg-[#1E40AF] text-white",
                  current &&
                    "border-[#1E40AF] bg-[#1E40AF] text-white ring-2 ring-[#3B82F6]/40 ring-offset-2 ring-offset-background",
                  !complete &&
                    !current &&
                    "border-muted-foreground/30 bg-background text-muted-foreground"
                )}
              >
                {complete ? (
                  <Check className="h-4 w-4" aria-hidden />
                ) : (
                  <span>{index + 1}</span>
                )}
              </span>
              <span
                className={cn(
                  "text-sm font-medium",
                  current || complete ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {step.label}
              </span>
              {index < steps.length - 1 ? (
                <span
                  className="mx-1 hidden h-px w-6 bg-border sm:block"
                  aria-hidden
                />
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
