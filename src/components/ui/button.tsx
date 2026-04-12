import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { LucideIcon } from "lucide-react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex flex-row items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] motion-reduce:active:scale-100 [&_svg]:pointer-events-none [&_svg]:inline-block [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:align-middle",
  {
    variants: {
      variant: {
        primary:
          "bg-blue-600 text-white hover:bg-blue-700 dark:bg-primary dark:text-primary-foreground dark:hover:bg-primary/90",
        secondary:
          "bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80",
        outline:
          "border border-gray-200 bg-background hover:bg-gray-50 dark:border-input",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        destructive:
          "bg-destructive text-white shadow-sm hover:bg-destructive/90",
        link: "text-blue-700 underline-offset-4 hover:underline dark:text-primary",
        /** @deprecated use `primary` */
        default:
          "bg-blue-600 text-white hover:bg-blue-700 dark:bg-primary dark:text-primary-foreground",
      },
      size: {
        default: "h-9 px-4 text-sm",
        sm: "h-9 px-3 text-sm",
        lg: "h-11 px-8",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  }
);

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "destructive"
  | "link"
  | "default";

export interface ButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children">,
    Omit<VariantProps<typeof buttonVariants>, "variant"> {
  asChild?: boolean;
  variant?: ButtonVariant;
  /** Shows spinner; visible label hidden but kept for width */
  loading?: boolean;
  icon?: LucideIcon;
  iconPosition?: "left" | "right";
  children?: React.ReactNode;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size,
      asChild = false,
      loading = false,
      icon: Icon,
      iconPosition = "left",
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const v =
      variant === "default"
        ? "primary"
        : (variant as Exclude<ButtonVariant, "default">);
    const Comp = asChild ? Slot : "button";
    const showIcon = Icon && !loading;
    const leftIcon = showIcon && iconPosition === "left";
    const rightIcon = showIcon && iconPosition === "right";

    const inner = (
      <span className="inline-flex flex-row items-center justify-center gap-2">
        {loading ? (
          <Loader2
            className="size-4 shrink-0 animate-spin motion-reduce:animate-none"
            aria-hidden
          />
        ) : null}
        {leftIcon ? <Icon className="shrink-0" aria-hidden /> : null}
        {children != null && children !== false ? (
          <span
            className={cn(
              "inline-flex min-w-0 flex-row items-center gap-2",
              loading && "sr-only"
            )}
            aria-hidden={loading || undefined}
          >
            {children}
          </span>
        ) : null}
        {rightIcon ? <Icon className="shrink-0" aria-hidden /> : null}
      </span>
    );

    if (asChild) {
      return (
        <Comp
          className={cn(buttonVariants({ variant: v, size, className }))}
          ref={ref}
          {...props}
        >
          {inner}
        </Comp>
      );
    }

    return (
      <Comp
        className={cn(buttonVariants({ variant: v, size, className }))}
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading}
        {...props}
      >
        {loading && children != null ? (
          <span className="inline-grid w-full place-items-center">
            <span
              className="invisible col-start-1 row-start-1 flex items-center justify-center gap-2 [&:empty]:hidden"
              aria-hidden
            >
              {leftIcon ? <Icon className="shrink-0" /> : null}
              <span className="inline-flex items-center gap-2">{children}</span>
              {rightIcon ? <Icon className="shrink-0" /> : null}
            </span>
            <span className="col-start-1 row-start-1 flex items-center justify-center gap-2">
              <Loader2
                className="size-4 shrink-0 animate-spin motion-reduce:animate-none"
                aria-hidden
              />
              <span className="sr-only">
                {typeof children === "string" ? children : "Loading"}
              </span>
            </span>
          </span>
        ) : (
          inner
        )}
      </Comp>
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
