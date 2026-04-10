import { trpc } from "@/lib/trpc/react";

/** Admin dashboard KPIs (analytics — admin only). */
export function useDashboardKpis() {
  return trpc.analytics.dashboardStats.useQuery();
}

export function useDashboardHeadcount(departmentId?: string) {
  return trpc.analytics.headcountTrend.useQuery(
    { departmentId },
    { enabled: true }
  );
}

export function useDashboardLeaveSummary() {
  return trpc.analytics.leaveSummary.useQuery();
}

export function useDashboardRecruitmentFunnel() {
  return trpc.analytics.recruitmentFunnel.useQuery();
}

export function useDashboardRecentActivity() {
  return trpc.analytics.recentActivity.useQuery();
}

export function useDashboardPendingActions() {
  return trpc.analytics.pendingActions.useQuery();
}
