"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function EmployeeOnboardingError({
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
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-4 p-6">
      <p className="text-center text-sm text-muted-foreground">
        {error.message || "Could not load your onboarding tasks."}
      </p>
      <Button type="button" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
