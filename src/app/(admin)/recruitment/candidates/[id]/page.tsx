import { CandidateProfileClient } from "@/components/recruitment/candidate-profile-client";

export default async function CandidateProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CandidateProfileClient candidateId={id} />;
}
