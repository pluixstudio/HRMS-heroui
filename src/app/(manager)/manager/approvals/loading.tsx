import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="p-6">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="mt-6 h-64 w-full rounded-lg" />
    </div>
  );
}
