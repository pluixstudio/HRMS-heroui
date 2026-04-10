import type { AuditAction } from "@prisma/client";

/** Spaces for underscores and camelCase/PascalCase boundaries (e.g. LeaveRequest → leave request). */
export function humanizeAuditEntityType(raw: string): string {
  return raw
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

const ENTITY_BADGE_LABELS: Record<string, string> = {
  "leave request": "Leave Request",
  leaverequest: "Leave Request",
  employee: "Employee",
  job: "Job Posting",
  "job posting": "Job Posting",
  document: "Document",
  "generated document": "Document",
  application: "Application",
};

/** Human-readable badge text for recent activity (not raw enum strings). */
export function formatAuditEntityBadgeLabel(entityType: string): string {
  const key = humanizeAuditEntityType(entityType);
  if (ENTITY_BADGE_LABELS[key]) return ENTITY_BADGE_LABELS[key];
  return key
    .split(" ")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function describeAuditAction(
  action: AuditAction,
  entityType: string,
  meta: Record<string, unknown> | null
): string {
  const label = humanizeAuditEntityType(entityType);
  const name =
    (typeof meta?.name === "string" && meta.name) ||
    (typeof meta?.title === "string" && meta.title) ||
    (typeof meta?.email === "string" && meta.email) ||
    "";

  switch (action) {
    case "CREATE":
      return name ? `Created ${label}: ${name}` : `Created ${label}`;
    case "UPDATE":
      return name ? `Updated ${label}: ${name}` : `Updated ${label}`;
    case "DELETE":
      return name ? `Deleted ${label}: ${name}` : `Deleted ${label}`;
    case "LOGIN":
      return "Signed in";
    case "LOGOUT":
      return "Signed out";
    case "EXPORT":
      return `Exported ${label}`;
    case "APPROVE":
      return name ? `Approved ${label}: ${name}` : `Approved ${label}`;
    case "REJECT":
      return name ? `Rejected ${label}: ${name}` : `Rejected ${label}`;
    case "SEND":
      return name ? `Sent ${label}: ${name}` : `Sent ${label}`;
    default:
      return name ? `${action} ${label}: ${name}` : `${action} ${label}`;
  }
}
