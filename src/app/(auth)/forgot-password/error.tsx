"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ForgotPasswordError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-destructive">Request failed</h1>
      <p className="text-sm text-muted-foreground">{error.message}</p>
      <Button type="button" variant="outline" size="sm" onClick={() => reset()}>
        Try again
      </Button>
    </div>
  );
}
