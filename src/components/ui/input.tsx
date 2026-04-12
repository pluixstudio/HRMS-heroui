import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { cn, formControlIconSvg } from "@/lib/utils";
import { Label } from "@/components/ui/label";

const inputBase =
  "flex h-9 min-w-0 w-full flex-row items-center rounded-md border bg-background px-3 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none";

const inputVariants = {
  default:
    "border-input focus-visible:border-[#1E40AF]",
  error:
    "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/30",
  readOnly:
    "cursor-default border-transparent bg-transparent shadow-none focus-visible:ring-0",
  disabled: "bg-[#F8FAFC] dark:bg-muted/50",
};

export interface InputProps extends React.ComponentProps<"input"> {
  /** Visual error state (red border + ring) */
  error?: boolean;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, error, readOnly, disabled, ...props }, ref) => {
    const state = error
      ? inputVariants.error
      : readOnly
        ? inputVariants.readOnly
        : inputVariants.default;
    return (
      <input
        type={type}
        className={cn(
          inputBase,
          state,
          disabled && inputVariants.disabled,
          className
        )}
        ref={ref}
        readOnly={readOnly}
        disabled={disabled}
        aria-invalid={error || undefined}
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
    const pad =
      iconPosition === "left" ? "pl-10" : "pr-10";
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
