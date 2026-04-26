"use client";

import * as React from "react";
import { Palette } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export type ColorPickerButtonProps = {
  id?: string;
  value: string;
  onChange: (hex: string) => void;
  onBlur?: () => void;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
};

/** Hidden native color input + styled trigger (avoids raw color widget in the layout). */
export function ColorPickerButton({
  id,
  value,
  onChange,
  onBlur,
  disabled,
  className,
  "aria-label": ariaLabel = "Pick a colour",
}: ColorPickerButtonProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);

  return (
    <div className={cn("inline-flex items-center gap-2", className)}>
      <input
        ref={inputRef}
        id={id}
        type="color"
        className="sr-only"
        value={value}
        disabled={disabled}
        aria-hidden
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-10 gap-2 px-3"
        isDisabled={disabled}
        aria-label={ariaLabel}
        onClick={() => inputRef.current?.click()}
      >
        <span
          className="size-6 shrink-0 rounded border border-gray-200 shadow-sm"
          style={{ backgroundColor: value }}
          aria-hidden
        />
        <Palette className="size-4 text-muted-foreground" aria-hidden />
        <span className="text-xs font-medium">Colour</span>
      </Button>
    </div>
  );
}
