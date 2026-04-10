import { Skeleton } from "@/components/ui/skeleton";

export default function CandidateOnboardingLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <Skeleton className="mx-auto h-8 w-48 max-w-full" />
      <Skeleton className="mx-auto h-4 w-full max-w-md" />
      <Skeleton className="mx-auto h-72 w-full max-w-lg rounded-xl" />
    </div>
  );
}
