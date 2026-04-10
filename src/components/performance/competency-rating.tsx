"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { RATING_LABELS } from "@/lib/performance-constants";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type CompetencyRatingProps = {
  label: string;
  description?: string;
  value: number;
  onChange: (v: number) => void;
  comment?: string;
  onCommentChange?: (v: string) => void;
  disabled?: boolean;
  idPrefix: string;
};

export function CompetencyRating({
  label,
  description,
  value,
  onChange,
  comment,
  onCommentChange,
  disabled,
  idPrefix,
}: CompetencyRatingProps) {
  return (
    <div className="space-y-3 rounded-xl border border-border bg-white p-4 shadow-sm dark:bg-card">
      <div>
        <p className="text-sm font-medium text-foreground">{label}</p>
        {description ? (
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        ) : null}
      </div>
      <fieldset disabled={disabled} className="space-y-2">
        <legend className="sr-only">{label} rating 1 to 5</legend>
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onChange(n)}
              className={cn(
                "flex size-10 items-center justify-center rounded-full border-2 text-sm font-medium ring-offset-2 transition-[colors,box-shadow]",
                value === n
                  ? "border-[#1E40AF] bg-[#DBEAFE] text-[#1E40AF]"
                  : "border-border bg-white text-muted-foreground hover:border-[#3B82F6]/50 hover:ring-2 hover:ring-[#3B82F6]/35 dark:bg-card"
              )}
              aria-pressed={value === n}
              aria-label={`${n} — ${RATING_LABELS[n]}`}
            >
              {n}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {RATING_LABELS[value] ?? "Select a rating"}
        </p>
      </fieldset>
      {onCommentChange ? (
        <div className="space-y-1">
          <Label htmlFor={`${idPrefix}-comment`} className="text-xs">
            Comments (optional)
          </Label>
          <Textarea
            id={`${idPrefix}-comment`}
            rows={2}
            value={comment ?? ""}
            onChange={(e) => onCommentChange(e.target.value)}
            disabled={disabled}
            className="text-sm"
          />
        </div>
      ) : null}
    </div>
  );
}
