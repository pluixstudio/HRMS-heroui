import { ManagerReportProfileClient } from "@/components/manager/manager-report-profile-client";

export default async function ManagerReportProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ManagerReportProfileClient id={id} />;
}
