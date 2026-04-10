import { CandidateApplicationStatusClient } from "@/components/candidate/candidate-application-status-client";

export default async function ApplicationStatusPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;
  return <CandidateApplicationStatusClient applicationId={id} />;
}
