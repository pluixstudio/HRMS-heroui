import { ManagerLeaveApprovalsClient } from "@/components/manager/manager-leave-approvals-client";

export default async function ManagerApprovalsPage({
  searchParams,
}: {
  searchParams: Promise<{ focus?: string }>;
}) {
  const { focus } = await searchParams;
  return <ManagerLeaveApprovalsClient focusRequestId={focus} />;
}
