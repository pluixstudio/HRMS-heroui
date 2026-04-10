import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const skeletonVariants = cva(
  "animate-pulse rounded-md bg-muted motion-reduce:animate-none",
  {
    variants: {
      variant: {
        text: "h-4 w-full max-w-[20rem]",
        circle: "rounded-full",
        card: "h-32 w-full rounded-xl",
        "table-row": "h-12 w-full rounded-none",
      },
    },
    defaultVariants: {
      variant: "text",
    },
  }
);

const circleSizes: Record<"sm" | "md" | "lg", string> = {
  sm: "h-8 w-8",
  md: "h-10 w-10",
  lg: "h-14 w-14",
};

export interface SkeletonProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof skeletonVariants> {
  /** Used when variant=circle */
  circleSize?: keyof typeof circleSizes;
}

function Skeleton({
  className,
  variant,
  circleSize = "md",
  ...props
}: SkeletonProps) {
  if (variant === "circle") {
    return (
      <div
        className={cn(
          skeletonVariants({ variant: "circle" }),
          circleSizes[circleSize],
          className
        )}
        {...props}
      />
    );
  }
  return (
    <div
      className={cn(skeletonVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Skeleton, skeletonVariants };
