import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-4 p-6" aria-busy="true" aria-live="polite">
      <Skeleton className="h-9 w-48 max-w-full sm:w-64" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}
