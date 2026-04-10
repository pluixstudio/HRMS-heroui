import { Skeleton } from "@/components/ui/skeleton";

export default function SettingsOnboardingLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <Skeleton className="h-8 w-56 max-w-full" />
      <Skeleton className="h-48 w-full max-w-2xl rounded-xl" />
      <Skeleton className="h-64 w-full max-w-2xl rounded-xl" />
    </div>
  );
}
