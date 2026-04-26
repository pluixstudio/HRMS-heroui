"use client";

import * as React from "react";
import type { LucideIcon } from "lucide-react";
import type { InputVariants } from "@heroui/styles";
import { Input as HeroInput, type InputProps as HeroInputProps } from "@heroui/react";
import { cn, formControlIconSvg } from "@/lib/utils";
import { Label } from "@/components/ui/label";

type HeroInputVariant = NonNullable<InputVariants["variant"]>;

/** `bordered` maps to HeroUI secondary (bordered field). */
type InputVariantName = "primary" | "secondary" | "bordered";

function toHeroVariant(
  v: InputVariantName | HeroInputVariant | undefined
): HeroInputVariant {
  if (v === "bordered" || v === undefined) return "secondary";
  return v;
}

const errorFieldCn =
  "border-destructive focus-visible:border-destructive focus-visible:ring-2 focus-visible:ring-destructive/30";

export interface InputProps extends Omit<HeroInputProps, "variant"> {
  /** Visual error state (red border + ring) */
  error?: boolean;
  /**
   * `bordered` maps to HeroUI `secondary` (bordered field style).
   * @default "bordered"
   */
  variant?: InputVariantName | HeroInputVariant;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      type,
      error,
      readOnly,
      disabled,
      variant = "bordered",
      ...props
    },
    ref
  ) => {
    return (
      <HeroInput
        ref={ref}
        type={type}
        variant={toHeroVariant(variant)}
        aria-invalid={error || undefined}
        readOnly={readOnly}
        disabled={disabled}
        className={cn(error && errorFieldCn, className)}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export type InputFieldProps = Omit<InputProps, "id"> & {
  id: string;
  label: string;
  hint?: string;
  errorMessage?: string;
  required?: boolean;
  className?: string;
  containerClassName?: string;
};

function InputField({
  id,
  label,
  hint,
  errorMessage,
  required,
  className,
  containerClassName,
  error,
  ...inputProps
}: InputFieldProps) {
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
      <Input
        id={id}
        className={className}
        error={hasError}
        required={required}
        aria-describedby={
          [hint && `${id}-hint`, errorMessage && `${id}-error`]
            .filter(Boolean)
            .join(" ") || undefined
        }
        {...inputProps}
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

export type InputWithIconProps = InputProps & {
  icon: LucideIcon;
  iconPosition?: "left" | "right";
};

const InputWithIcon = React.forwardRef<HTMLInputElement, InputWithIconProps>(
  (
    { className, icon: Icon, iconPosition = "left", error, ...props },
    ref
  ) => {
    const pad = iconPosition === "left" ? "pl-10" : "pr-10";
    return (
      <div className={cn("relative w-full", formControlIconSvg)}>
        <span
          className={cn(
            "pointer-events-none absolute top-1/2 z-[1] inline-flex -translate-y-1/2 items-center justify-center text-muted-foreground",
            iconPosition === "left" ? "left-3" : "right-3"
          )}
          aria-hidden
        >
          <Icon className="size-4" />
        </span>
        <Input
          ref={ref}
          className={cn(pad, className)}
          error={error}
          {...props}
        />
      </div>
    );
  }
);
InputWithIcon.displayName = "InputWithIcon";

export { Input, InputField, InputWithIcon };
