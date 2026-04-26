"use client";

import * as React from "react";
import type { VariantProps } from "tailwind-variants";
import {
  Avatar as HeroAvatar,
  AvatarFallback,
  AvatarImage,
  avatarVariants,
} from "@heroui/react";
import { cn } from "@/lib/utils";

type HeroAvatarSize = NonNullable<VariantProps<typeof avatarVariants>["size"]>;
type AvatarSize = HeroAvatarSize | "xl";

function toHeroAvatarSize(size: AvatarSize | undefined): HeroAvatarSize {
  if (size === "xl") return "lg";
  return size ?? "md";
}

const Avatar = React.forwardRef<
  HTMLSpanElement,
  Omit<React.ComponentPropsWithoutRef<typeof HeroAvatar>, "size"> & {
    /** shadcn sizes; `xl` maps to HeroUI `lg` */
    size?: AvatarSize;
  }
>(({ className, size = "md", ...props }, ref) => {
  const heroSize = toHeroAvatarSize(size);
  return (
    <HeroAvatar ref={ref} size={heroSize} className={className} {...props} />
  );
});
Avatar.displayName = "Avatar";

export type AvatarWithNameProps = {
  src?: string | null;
  alt?: string;
  name: string;
  subtitle?: string | null;
  size?: AvatarSize;
  className?: string;
};

function initialsFromName(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function AvatarWithName({
  src,
  alt,
  name,
  subtitle,
  size = "md",
  className,
}: AvatarWithNameProps) {
  const heroSize = toHeroAvatarSize(size);
  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <Avatar size={heroSize}>
        {src ? <AvatarImage src={src} alt={alt ?? name} /> : null}
        <AvatarFallback>{initialsFromName(name)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1 text-left">
        <p className="truncate text-sm font-medium leading-tight text-foreground">
          {name}
        </p>
        {subtitle ? (
          <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
        ) : null}
      </div>
    </div>
  );
}

export { Avatar, AvatarImage, AvatarFallback, avatarVariants, AvatarWithName };
