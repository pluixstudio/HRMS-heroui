import { EmployeeStatus, type Prisma } from "@prisma/client";
import { endOfDay } from "date-fns";

/** Employed at instant `at` (UTC end-of-day): started by then, not terminated on/before then. */
export function employedAtFilter(
  at: Date,
  departmentId?: string
): Prisma.EmployeeWhereInput {
  const t = endOfDay(at);
  return {
    startDate: { lte: t },
    OR: [
      { status: { not: EmployeeStatus.TERMINATED } },
      { updatedAt: { gt: t } },
    ],
    ...(departmentId ? { departmentId } : {}),
  };
}
