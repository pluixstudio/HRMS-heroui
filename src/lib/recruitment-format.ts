import type { JobStatus, PipelineStage } from "@prisma/client";
import type { BadgeStatus } from "@/components/ui/badge";

export function jobStatusBadgeStatus(s: JobStatus): BadgeStatus {
  switch (s) {
    case "DRAFT":
      return "draft";
    case "PUBLISHED":
      return "published";
    case "CLOSED":
      return "closed";
    default:
      return "draft";
  }
}

export function jobStatusLabel(s: JobStatus): string {
  switch (s) {
    case "DRAFT":
      return "Draft";
    case "PUBLISHED":
      return "Published";
    case "CLOSED":
      return "Closed";
    default:
      return s;
  }
}

export function pipelineStageLabel(s: PipelineStage): string {
  return s
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export const PIPELINE_STAGES: PipelineStage[] = [
  "APPLIED",
  "SCREENING",
  "INTERVIEW",
  "OFFER",
  "HIRED",
  "REJECTED",
];

export function pipelineStageBadgeStatus(s: PipelineStage): BadgeStatus {
  switch (s) {
    case "HIRED":
      return "approved";
    case "REJECTED":
      return "rejected";
    case "OFFER":
    case "INTERVIEW":
      return "in_progress";
    case "SCREENING":
      return "pending";
    case "APPLIED":
    default:
      return "pending";
  }
}
