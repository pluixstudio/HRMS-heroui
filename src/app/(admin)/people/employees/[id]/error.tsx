"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Error({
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
    <div className="flex flex-col items-center justify-center gap-4 py-16 text-center">
      <h2 className="text-lg font-medium text-[#111827]">
        Could not load profile
      </h2>
      <p className="max-w-md text-sm text-muted-foreground">
        {error.message || "Please try again or return to the directory."}
      </p>
      <div className="flex gap-2">
        <Button type="button" variant="outline" asChild>
          <Link href="/people/employees">Back to employees</Link>
        </Button>
        <Button type="button" onClick={reset}>
          Try again
        </Button>
      </div>
    </div>
  );
}
