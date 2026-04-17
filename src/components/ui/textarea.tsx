"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";

const textareaBase =
  "flex min-h-[100px] min-w-0 w-full rounded-md border bg-background px-3 py-2 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none";

const textareaVariants = {
  default:
    "border-input focus-visible:border-[#2E7D32] focus-visible:ring-[#4CAF50]/30",
  error:
    "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/30",
  readOnly:
    "cursor-default border-transparent bg-transparent shadow-none focus-visible:ring-0",
  disabled: "bg-[#F8FAFC] dark:bg-muted/50",
};

export interface TextareaProps extends React.ComponentProps<"textarea"> {
  error?: boolean;
  /** Grow height with content (min height still applies) */
  autoGrow?: boolean;
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    { className, error, readOnly, disabled, autoGrow, onInput, ...props },
    ref
  ) => {
    const innerRef = React.useRef<HTMLTextAreaElement | null>(null);
    React.useImperativeHandle(ref, () => innerRef.current!);

    const adjust = React.useCallback(() => {
      const el = innerRef.current;
      if (!el || !autoGrow) return;
      el.style.height = "auto";
      el.style.height = `${Math.max(el.scrollHeight, 100)}px`;
    }, [autoGrow]);

    React.useLayoutEffect(() => {
      adjust();
    }, [adjust, props.value, props.defaultValue]);

    const state = error
      ? textareaVariants.error
      : readOnly
        ? textareaVariants.readOnly
        : textareaVariants.default;

    return (
      <textarea
        className={cn(
          textareaBase,
          state,
          disabled && textareaVariants.disabled,
          autoGrow && "resize-none overflow-hidden",
          className
        )}
        ref={innerRef}
        readOnly={readOnly}
        disabled={disabled}
        aria-invalid={error || undefined}
        rows={autoGrow ? 1 : undefined}
        onInput={(e) => {
          adjust();
          onInput?.(e);
        }}
        {...props}
      />
    );
  }
);
Textarea.displayName = "Textarea";

export type TextareaFieldProps = Omit<TextareaProps, "id"> & {
  id: string;
  label: string;
  hint?: string;
  errorMessage?: string;
  required?: boolean;
  containerClassName?: string;
};

function TextareaField({
  id,
  label,
  hint,
  errorMessage,
  required,
  containerClassName,
  error,
  ...textareaProps
}: TextareaFieldProps) {
  const hasError = Boolean(errorMessage) || error;
  return (
    <div className={cn("space-y-2", containerClassName)}>
      <Label
        htmlFor={id}
        className="text-xs font-normal text-muted-foreground"
      >
        {label}
        {required ? (
          <span className="text-destructive" aria-hidden>
            {" "}
            *
          </span>
        ) : null}
      </Label>
      <Textarea
        id={id}
        error={hasError}
        required={required}
        aria-describedby={
          [hint && `${id}-hint`, errorMessage && `${id}-error`]
            .filter(Boolean)
            .join(" ") || undefined
        }
        {...textareaProps}
      />
      {hint && !errorMessage ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {errorMessage ? (
        <p
          id={`${id}-error`}
          className="text-xs font-medium text-destructive"
          role="alert"
        >
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}

export { Textarea, TextareaField };
