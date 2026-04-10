/**
 * Top bar titles by pathname prefix (first match wins).
 */
const PREFIXES: { prefix: string; title: string }[] = [
  { prefix: "/manager/dashboard", title: "Manager dashboard" },
  { prefix: "/manager/team", title: "My team" },
  { prefix: "/manager/approvals", title: "Leave approvals" },
  { prefix: "/analytics", title: "Analytics" },
  { prefix: "/notifications", title: "Notifications" },
  { prefix: "/dashboard", title: "Dashboard" },
  { prefix: "/people/employees", title: "Employees" },
  { prefix: "/people/departments", title: "Departments" },
  { prefix: "/people/org-chart", title: "Org chart" },
  { prefix: "/people/onboarding", title: "Onboarding" },
  { prefix: "/recruitment/jobs", title: "Job listings" },
  { prefix: "/recruitment/pipeline", title: "Pipeline" },
  { prefix: "/recruitment/applications", title: "Applications" },
  { prefix: "/recruitment/candidates", title: "Candidates" },
  { prefix: "/documents/templates", title: "Templates" },
  { prefix: "/documents/generate", title: "Generate document" },
  { prefix: "/documents/log", title: "Document log" },
  { prefix: "/time/leave-requests", title: "Leave requests" },
  { prefix: "/time/calendar", title: "Calendar" },
  { prefix: "/time/attendance", title: "Attendance" },
  { prefix: "/performance/probation", title: "Probation" },
  { prefix: "/performance/appraisals", title: "Appraisals" },
  { prefix: "/settings/company", title: "Company settings" },
  { prefix: "/settings/leave-types", title: "Leave types" },
  { prefix: "/settings/roles", title: "Roles" },
  { prefix: "/settings/integrations", title: "Integrations" },
  { prefix: "/settings/onboarding", title: "Onboarding workflows" },
  { prefix: "/workspace-setup", title: "Workspace setup" },
  { prefix: "/onboarding/", title: "Pre-start onboarding" },
  { prefix: "/onboarding", title: "My onboarding" },
  { prefix: "/search", title: "Search" },
  { prefix: "/me/notifications", title: "Notifications" },
  { prefix: "/me/dashboard", title: "My dashboard" },
  { prefix: "/me/onboarding", title: "Onboarding" },
  { prefix: "/me/profile", title: "My profile" },
  { prefix: "/me/leave", title: "Leave" },
  { prefix: "/me/calendar", title: "My calendar" },
  { prefix: "/me/documents", title: "My documents" },
  { prefix: "/me/performance", title: "My performance" },
];

export function titleForPath(pathname: string): string {
  const hit = PREFIXES.find((p) => pathname === p.prefix || pathname.startsWith(`${p.prefix}/`));
  return hit?.title ?? "HRMS Core";
}
