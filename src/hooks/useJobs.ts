import { trpc } from "@/lib/trpc/react";
import type { JobStatus } from "@prisma/client";

export function useJobsList(filters: {
  search?: string;
  status?: JobStatus;
  departmentId?: string;
  page?: number;
  pageSize?: number;
}) {
  return trpc.recruitment.listJobs.useQuery(filters);
}

export function useJob(id: string | undefined) {
  return trpc.recruitment.getJob.useQuery(
    { id: id! },
    { enabled: Boolean(id) }
  );
}

export function useCreateJob() {
  return trpc.recruitment.createJob.useMutation();
}

export function useUpdateJob() {
  return trpc.recruitment.updateJob.useMutation();
}

export function useCloseJob() {
  return trpc.recruitment.closeJob.useMutation();
}

export function useDeleteJob() {
  return trpc.recruitment.deleteJob.useMutation();
}

export function useHiringManagers() {
  return trpc.recruitment.hiringManagers.useQuery();
}

/** Alias — same as {@link useJobsList}. */
export { useJobsList as useJobs };
