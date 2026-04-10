import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-4 p-6" aria-busy="true" aria-live="polite">
      <Skeleton className="h-9 w-72" />
      <Skeleton className="h-96 w-full max-w-2xl rounded-xl" />
    </div>
  );
}
