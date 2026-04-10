import { JobFormClient } from "@/components/recruitment/job-form-client";

export default async function EditJobPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <JobFormClient jobId={id} />;
}
