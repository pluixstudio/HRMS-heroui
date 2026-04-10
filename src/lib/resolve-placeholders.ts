import { format } from "date-fns";
import type {
  EmployeeWorkLocation,
  EmploymentType,
} from "@prisma/client";
import { formatMoney } from "@/lib/document-placeholders";
import { employmentTypeLabel } from "@/lib/employee-format";

/** Employee row with relations needed for document placeholders. */
export type EmployeePlaceholderSource = {
  firstName: string;
  lastName: string;
  jobTitle: string;
  email: string;
  phone: string | null;
  employeeCode: string;
  startDate: Date;
  contractEndDate: Date | null;
  salary: unknown;
  noticePeriod: string | null;
  employmentType: EmploymentType;
  workLocation: EmployeeWorkLocation;
  department: { name: string };
  manager: { firstName: string; lastName: string } | null;
};

export function companyDisplayName(): string {
  return process.env.COMPANY_DISPLAY_NAME?.trim() || "HRMS Core";
}

function workLocationLabel(w: EmployeeWorkLocation): string {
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

/**
 * Full map of standard placeholder keys → values.
 * Salary is only populated when `includeSalary` is true (admin); otherwise "—".
 */
export function buildEmployeePlaceholderBase(
  e: EmployeePlaceholderSource,
  options: { includeSalary: boolean }
): Record<string, string> {
  const cn = companyDisplayName();
  const salaryStr =
    options.includeSalary && e.salary != null
      ? formatMoney(e.salary)
      : options.includeSalary
        ? "—"
        : "—";

  return {
    employee_name: `${e.firstName} ${e.lastName}`,
    first_name: e.firstName,
    last_name: e.lastName,
    full_name: `${e.firstName} ${e.lastName}`,
    job_title: e.jobTitle,
    department: e.department.name,
    email: e.email,
    phone: e.phone ?? "",
    employee_code: e.employeeCode,
    start_date: format(e.startDate, "dd MMMM yyyy"),
    contract_end_date: e.contractEndDate
      ? format(e.contractEndDate, "dd MMMM yyyy")
      : "N/A",
    salary: salaryStr,
    manager_name: e.manager
      ? `${e.manager.firstName} ${e.manager.lastName}`
      : "TBD",
    company_name: cn,
    today_date: format(new Date(), "dd MMMM yyyy"),
    notice_period: e.noticePeriod ?? "As per contract",
    employment_type: employmentTypeLabel(e.employmentType),
    work_location: workLocationLabel(e.workLocation),
  };
}

/** Resolve requested keys using the base map; missing keys → "". */
export function resolvePlaceholderKeys(
  keys: string[],
  base: Record<string, string>
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of keys) {
    out[k] = base[k] ?? "";
  }
  return out;
}
