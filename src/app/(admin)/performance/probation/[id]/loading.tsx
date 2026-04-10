import { Skeleton } from "@/components/ui/skeleton";

export default function ProbationDetailLoading() {
  return (
    <div className="mx-auto max-w-3xl space-y-6" aria-busy="true" aria-live="polite">
      <Skeleton className="h-9 w-2/3 max-w-md" />
      <Skeleton className="h-64 w-full rounded-xl" />
      <Skeleton className="h-32 w-full rounded-xl" />
    </div>
  );
}
