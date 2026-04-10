import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-4 p-6" aria-busy="true" aria-live="polite">
      <Skeleton className="mx-auto h-10 w-full max-w-sm" />
      <Skeleton className="mx-auto h-64 w-full max-w-md rounded-xl" />
    </div>
  );
}
