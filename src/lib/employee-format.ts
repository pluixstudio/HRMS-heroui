import type {
  EmployeeStatus,
  EmploymentType,
  PayFrequency,
  EmployeeWorkLocation,
  ProbationDays,
  UserRole,
} from "@prisma/client";
import type { BadgeStatus } from "@/components/ui/badge";

export function employmentTypeLabel(t: EmploymentType): string {
  switch (t) {
    case "FULL_TIME":
      return "Full-time";
    case "PART_TIME":
      return "Part-time";
    case "CONTRACTOR":
      return "Contractor";
    case "INTERN":
      return "Intern";
    default:
      return t;
  }
}

export function employeeStatusBadgeStatus(s: EmployeeStatus): BadgeStatus {
  switch (s) {
    case "ACTIVE":
      return "active";
    case "INACTIVE":
      return "inactive";
    case "ON_LEAVE":
      return "on_leave";
    case "TERMINATED":
      return "terminated";
    default:
      return "inactive";
  }
}

export function employeeStatusLabel(s: EmployeeStatus): string {
  switch (s) {
    case "ACTIVE":
      return "Active";
    case "INACTIVE":
      return "Inactive";
    case "ON_LEAVE":
      return "On Leave";
    case "TERMINATED":
      return "Terminated";
    default:
      return s;
  }
}

export function payFrequencyLabel(p: PayFrequency): string {
  switch (p) {
    case "MONTHLY":
      return "Monthly";
    case "WEEKLY":
      return "Weekly";
    case "BIWEEKLY":
      return "Bi-weekly";
    default:
      return p;
  }
}

export function workLocationLabel(w: EmployeeWorkLocation): string {
  switch (w) {
    case "OFFICE":
      return "Office";
    case "REMOTE":
      return "Remote";
    case "HYBRID":
      return "Hybrid";
    default:
      return w;
  }
}

export function probationDaysLabel(d: ProbationDays): string {
  switch (d) {
    case "ZERO":
      return "None";
    case "THIRTY":
      return "30 days";
    case "SIXTY":
      return "60 days";
    case "NINETY":
      return "90 days";
    default:
      return d;
  }
}

export function userRoleLabel(r: UserRole): string {
  switch (r) {
    case "ADMIN":
      return "Admin";
    case "MANAGER":
      return "Manager";
    case "EMPLOYEE":
      return "Employee";
    default:
      return r;
  }
}

export function maskNationalId(value: string | null | undefined): string {
  if (!value) return "—";
  if (value.length <= 4) return "••••";
  return `••••${value.slice(-4)}`;
}

export function maskBankDetails(
  value: unknown
): { display: string; full: string } {
  if (value == null) {
    return { display: "—", full: "" };
  }
  const full =
    typeof value === "string" ? value : JSON.stringify(value, null, 2);
  if (full.length <= 8) {
    return { display: "••••••••", full };
  }
  return {
    display: `${full.slice(0, 2)}••••••••${full.slice(-4)}`,
    full,
  };
}
