import { Suspense } from "react";
import { AdminLeaveRequestsClient } from "@/components/leave/admin-leave-requests-client";

export default function LeaveRequestsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-muted-foreground" aria-busy="true">
          Loading leave requests…
        </div>
      }
    >
      <AdminLeaveRequestsClient />
    </Suspense>
  );
}
