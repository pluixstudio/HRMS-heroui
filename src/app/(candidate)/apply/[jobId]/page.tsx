import { CandidateApplyClient } from "@/components/candidate/candidate-apply-client";

export default async function CandidateApplyPage({
  params,
}: {
  params: Promise<{ jobId: string }>;
}) {
  const { jobId } = await params;
  return <CandidateApplyClient jobId={jobId} />;
}
