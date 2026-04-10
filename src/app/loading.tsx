import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-4 p-6" aria-busy="true" aria-live="polite">
      <Skeleton className="mx-auto h-10 w-full max-w-md rounded-lg" />
      <Skeleton className="mx-auto h-48 w-full max-w-lg rounded-xl" />
    </div>
  );
}
