"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function ForgotPasswordPage() {
  const [sent, setSent] = React.useState(false);
  const [pending, setPending] = React.useState(false);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setTimeout(() => {
      setPending(false);
      setSent(true);
      toast.success("Check your inbox", {
        description: "We sent a reset link if that email exists in our system.",
      });
    }, 600);
  }

  return (
    <motion.div
      className="w-full max-w-md"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <Card className="border-border shadow-md">
        <CardHeader className="space-y-1 pb-6">
          <CardTitle className="text-2xl">Reset password</CardTitle>
          <CardDescription>
            Enter your work email and we&apos;ll send you a secure link to
            choose a new password.
          </CardDescription>
        </CardHeader>
        {!sent ? (
          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@company.com"
                  required
                />
              </div>
            </CardContent>
            <CardFooter className="mt-2 flex flex-col gap-4">
              <Button type="submit" className="w-full" isDisabled={pending}>
                {pending ? "Sending…" : "Send reset link"}
              </Button>
            </CardFooter>
          </form>
        ) : (
          <CardContent className="pb-6">
            <p className="text-sm text-muted-foreground">
              If an account exists for that address, you&apos;ll receive an
              email shortly. You can close this tab or return to log in.
            </p>
          </CardContent>
        )}
        <CardFooter className="border-t border-border pt-6">
          <Link
            href="/login"
            className={cn(
              buttonVariants({ variant: "ghost", size: "md" }),
              "font-semibold flex w-full items-center justify-center"
            )}
          >
            Back to log in
          </Link>
        </CardFooter>
      </Card>
    </motion.div>
  );
}
