import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div
      className="mx-auto max-w-screen-xl space-y-8 px-4 py-6 md:px-6"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="space-y-2">
        <Skeleton className="h-8 w-48 max-w-full" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="animate-pulse rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-sm"
          >
            <Skeleton className="mb-3 h-3 w-28" />
            <Skeleton className="mb-2 h-9 w-16" />
            <Skeleton className="h-3 w-36" />
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
        <Skeleton className="mb-2 h-6 w-40" />
        <Skeleton className="mb-4 h-4 w-64" />
        <Skeleton className="h-40 w-full rounded-lg" />
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
          <Skeleton className="mb-4 h-6 w-48" />
          <Skeleton className="h-[300px] w-full rounded-lg" />
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
          <Skeleton className="mb-4 h-6 w-44" />
          <Skeleton className="h-[300px] w-full rounded-lg" />
        </div>
      </div>
    </div>
  );
}
