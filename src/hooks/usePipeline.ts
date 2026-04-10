import { trpc } from "@/lib/trpc/react";

export function useJobsForPipeline() {
  return trpc.recruitment.jobsForPipeline.useQuery();
}

export function usePipelineByJob(jobId: string | undefined) {
  return trpc.recruitment.pipelineByJob.useQuery(
    { jobId: jobId! },
    { enabled: Boolean(jobId) }
  );
}

/** Alias for pipeline data by job (Kanban). */
export function usePipeline(jobId: string | undefined) {
  return usePipelineByJob(jobId);
}
