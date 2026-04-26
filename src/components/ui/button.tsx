"use client";

export { Button, buttonVariants } from "@heroui/react";
export type {
  ButtonProps,
  ButtonVariants,
} from "@heroui/react/button";

export type ButtonVariant = NonNullable<
  import("@heroui/react/button").ButtonVariants["variant"]
>;
