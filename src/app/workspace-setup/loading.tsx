import { Skeleton } from "@/components/ui/skeleton";

export default function WorkspaceSetupLoading() {
  return (
    <main
      id="main-content"
      className="min-h-screen bg-muted/40 px-4 py-10 sm:px-6"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="mx-auto max-w-lg space-y-6">
        <div className="space-y-3 text-center">
          <Skeleton className="mx-auto h-12 w-12 rounded-xl" />
          <Skeleton className="mx-auto h-8 w-64" />
          <Skeleton className="mx-auto h-4 w-full max-w-sm" />
        </div>
        <Skeleton className="h-2 w-full rounded-full" />
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
    </main>
  );
}
