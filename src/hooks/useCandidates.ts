import { trpc } from "@/lib/trpc/react";
import type { PipelineStage } from "@prisma/client";

export function useCandidatesList(filters: {
  search?: string;
  stage?: PipelineStage;
  jobId?: string;
  dateFrom?: Date;
  dateTo?: Date;
  page?: number;
  pageSize?: number;
}) {
  return trpc.recruitment.listCandidates.useQuery(filters);
}

export function useCandidate(id: string | undefined) {
  return trpc.recruitment.getCandidate.useQuery(
    { id: id! },
    { enabled: Boolean(id) }
  );
}

export function useUpdateApplicationRating() {
  return trpc.recruitment.updateApplicationRating.useMutation();
}

export function useSetApplicationTags() {
  return trpc.recruitment.setApplicationTags.useMutation();
}

export function useAddApplicationTag() {
  return trpc.recruitment.addApplicationTag.useMutation();
}

export function useRemoveApplicationTag() {
  return trpc.recruitment.removeApplicationTag.useMutation();
}

export function useInterviewNotes(applicationId: string | undefined) {
  return trpc.recruitment.listInterviewNotes.useQuery(
    { applicationId: applicationId! },
    { enabled: Boolean(applicationId) }
  );
}

export function useCreateInterviewNote() {
  return trpc.recruitment.createInterviewNote.useMutation();
}

export function useApplicationTimeline(applicationId: string | undefined) {
  return trpc.recruitment.applicationTimeline.useQuery(
    { applicationId: applicationId! },
    { enabled: Boolean(applicationId) }
  );
}

/** Alias — same as {@link useCandidatesList}. */
export { useCandidatesList as useCandidates };
