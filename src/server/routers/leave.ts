import { z } from "zod";
import { TRPCError } from "@trpc/server";
import {
  AuditAction,
  LeaveRequestStatus,
  Prisma,
} from "@prisma/client";
import {
  createTRPCRouter,
  adminProcedure,
  managerProcedure,
  protectedProcedure,
} from "@/server/trpc";
import { prisma } from "@/lib/prisma";
import {
  countWorkingDays,
  holidaySetFromList,
  hoursBetween,
  startOfDay,
} from "@/lib/leave-working-days";
import { format, isSaturday, isSunday } from "date-fns";
import { createNotification } from "@/lib/create-notification";
import { NOTIFICATION_TYPES } from "@/lib/notification-types";
import {
  safeCreateAuditLog,
  safeCreateAuditLogInTransaction,
} from "@/lib/safe-audit-log";

async function requireEmployee(userId: string) {
  const emp = await prisma.employee.findUnique({
    where: { userId },
    select: { id: true, firstName: true, lastName: true, email: true },
  });
  if (!emp) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "No employee profile linked to this account.",
    });
  }
  return emp;
}

async function requireManagerEmployeeId(userId: string) {
  const emp = await prisma.employee.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!emp) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "No employee profile for manager actions.",
    });
  }
  return emp.id;
}

async function directReportIds(managerEmployeeId: string) {
  const rows = await prisma.employee.findMany({
    where: { managerId: managerEmployeeId },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}

function calendarYearBounds() {
  const y = new Date().getFullYear();
  return {
    yearStart: new Date(y, 0, 1),
    yearEnd: new Date(y, 11, 31, 23, 59, 59, 999),
  };
}

async function loadHolidayDateSet() {
  const rows = await prisma.publicHoliday.findMany({
    select: { date: true },
  });
  return holidaySetFromList(rows);
}

const calendarRangeFieldsSchema = z.object({
  rangeStart: z.coerce.date(),
  rangeEnd: z.coerce.date(),
  leaveTypeId: z.string().uuid().optional(),
  leaveTypeIds: z.array(z.string().uuid()).optional(),
});

function leaveTypeIdsWhere(input: {
  leaveTypeId?: string;
  leaveTypeIds?: string[];
}): Prisma.LeaveRequestWhereInput {
  if (input.leaveTypeIds && input.leaveTypeIds.length > 0) {
    return { leaveTypeId: { in: input.leaveTypeIds } };
  }
  if (input.leaveTypeId) {
    return { leaveTypeId: input.leaveTypeId };
  }
  return {};
}

async function loadCalendarLeaveAndHolidays(
  input: z.infer<typeof calendarRangeFieldsSchema>,
  leaveScope: Prisma.LeaveRequestWhereInput,
  titleMode: "team" | "self"
) {
  const where: Prisma.LeaveRequestWhereInput = {
    ...leaveScope,
    status: {
      in: [LeaveRequestStatus.APPROVED, LeaveRequestStatus.PENDING],
    },
    startDate: { lte: input.rangeEnd },
    endDate: { gte: input.rangeStart },
    ...leaveTypeIdsWhere(input),
  };

  const [requests, holidays] = await Promise.all([
    prisma.leaveRequest.findMany({
      where,
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
          },
        },
        leaveType: true,
        approvedBy: {
          select: {
            email: true,
            employee: {
              select: { firstName: true, lastName: true },
            },
          },
        },
      },
    }),
    prisma.publicHoliday.findMany({
      where: {
        date: { gte: input.rangeStart, lte: input.rangeEnd },
      },
    }),
  ]);

  const leaveEvents = requests.map((r) => {
    const approverName = r.approvedBy?.employee
      ? `${r.approvedBy.employee.firstName} ${r.approvedBy.employee.lastName}`
      : r.approvedBy?.email ?? "—";
    const title =
      titleMode === "team"
        ? `${r.employee.firstName} · ${r.leaveType.name}`
        : r.leaveType.name;
    return {
      id: r.id,
      kind: "leave" as const,
      title,
      start: r.startDate,
      end: r.endDate,
      allDay: true as const,
      status: r.status,
      workingDays: Number(r.workingDays),
      employee: r.employee,
      leaveType: {
        id: r.leaveType.id,
        name: r.leaveType.name,
        colorHex: r.leaveType.colorHex,
      },
      approverName,
    };
  });

  const holidayEvents = holidays.map((h) => ({
    id: `holiday-${h.id}`,
    kind: "holiday" as const,
    title: h.name,
    start: h.date,
    end: h.date,
    allDay: true as const,
  }));

  return { leaveEvents, holidayEvents };
}

function validateRangeNoBlockedEndpoints(
  start: Date,
  end: Date,
  holidaySet: Set<string>
) {
  const s = startOfDay(start);
  const e = startOfDay(end);
  if (e < s) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "End date must be on or after start date.",
    });
  }
  const fmt = (d: Date) => format(d, "yyyy-MM-dd");
  if (isSaturday(s) || isSunday(s) || holidaySet.has(fmt(s))) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Start date cannot fall on a weekend or public holiday.",
    });
  }
  if (isSaturday(e) || isSunday(e) || holidaySet.has(fmt(e))) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "End date cannot fall on a weekend or public holiday.",
    });
  }
}

async function sumUsedDaysForType(
  employeeId: string,
  leaveTypeId: string,
  statuses: LeaveRequestStatus[],
  excludeRequestId?: string
) {
  const { yearStart, yearEnd } = calendarYearBounds();
  const rows = await prisma.leaveRequest.findMany({
    where: {
      employeeId,
      leaveTypeId,
      status: { in: statuses },
      id: excludeRequestId ? { not: excludeRequestId } : undefined,
      AND: [{ startDate: { lte: yearEnd } }, { endDate: { gte: yearStart } }],
    },
    select: { workingDays: true },
  });
  return rows.reduce((acc, r) => acc + Number(r.workingDays), 0);
}

async function notifyLeaveEmployee(
  employeeId: string,
  payload: Omit<Parameters<typeof createNotification>[0], "userId">
) {
  const emp = await prisma.employee.findUnique({
    where: { id: employeeId },
    select: { userId: true },
  });
  if (!emp?.userId) return;
  await createNotification({ ...payload, userId: emp.userId });
}

/** One row per display name (avoids duplicate cards when legacy rows share a label). */
function dedupeLeaveTypesByName<T extends { name: string }>(rows: T[]): T[] {
  const seen = new Set<string>();
  return rows.filter((t) => {
    const key = t.name.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function balancesPayloadForEmployee(employeeId: string) {
  const typesRaw = await prisma.leaveType.findMany({
    where: { visibleToEmployee: true },
  });
  const byId = new Map(typesRaw.map((t) => [t.id, t]));
  const types = dedupeLeaveTypesByName([...byId.values()]);
  const holidaySet = await loadHolidayDateSet();
  const balances = await Promise.all(
    types.map(async (t) => {
      const used = await sumUsedDaysForType(employeeId, t.id, [
        LeaveRequestStatus.APPROVED,
      ]);
      const pending = await sumUsedDaysForType(employeeId, t.id, [
        LeaveRequestStatus.PENDING,
      ]);
      const total = Number(t.annualAllowance);
      const remaining = total - used - pending;
      return {
        leaveTypeId: t.id,
        name: t.name,
        colorHex: t.colorHex,
        requiresCert: t.requiresCert,
        requiresApproval: t.requiresApproval,
        total,
        used,
        pending,
        remaining,
      };
    })
  );
  return { balances, holidayKeys: [...holidaySet] as string[] };
}

const leaveTypeCreateSchema = z.object({
  name: z.string().min(1),
  annualAllowance: z.number().nonnegative(),
  carryoverLimit: z.number().nonnegative(),
  requiresApproval: z.boolean().default(true),
  requiresCert: z.boolean().default(false),
  paid: z.boolean().default(true),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  visibleToEmployee: z.boolean().default(true),
});

const leaveTypeUpdateSchema = leaveTypeCreateSchema.partial().extend({
  id: z.string().uuid(),
});

export const leaveRouter = createTRPCRouter({
  listLeaveTypesAdmin: adminProcedure.query(async () => {
    const rows = await prisma.leaveType.findMany({ orderBy: { name: "asc" } });
    return dedupeLeaveTypesByName(rows);
  }),

  listLeaveTypesEmployee: protectedProcedure.query(async () => {
    const rows = await prisma.leaveType.findMany({
      where: { visibleToEmployee: true },
      orderBy: { name: "asc" },
    });
    return dedupeLeaveTypesByName(rows);
  }),

  createLeaveType: adminProcedure
    .input(leaveTypeCreateSchema)
    .mutation(async ({ ctx, input }) => {
      const row = await prisma.leaveType.create({
        data: {
          name: input.name,
          annualAllowance: input.annualAllowance,
          carryoverLimit: input.carryoverLimit,
          requiresApproval: input.requiresApproval,
          requiresCert: input.requiresCert,
          paid: input.paid,
          colorHex: input.colorHex,
          visibleToEmployee: input.visibleToEmployee,
        },
      });
      await safeCreateAuditLog({
        userId: ctx.user.id,
        action: AuditAction.CREATE,
        entityType: "LeaveType",
        entityId: row.id,
        metadata: { name: row.name },
      });
      return row;
    }),

  updateLeaveType: adminProcedure
    .input(leaveTypeUpdateSchema)
    .mutation(async ({ ctx, input }) => {
      const { id, ...rest } = input;
      const data: Prisma.LeaveTypeUpdateInput = {};
      if (rest.name !== undefined) data.name = rest.name;
      if (rest.annualAllowance !== undefined)
        data.annualAllowance = rest.annualAllowance;
      if (rest.carryoverLimit !== undefined)
        data.carryoverLimit = rest.carryoverLimit;
      if (rest.requiresApproval !== undefined)
        data.requiresApproval = rest.requiresApproval;
      if (rest.requiresCert !== undefined) data.requiresCert = rest.requiresCert;
      if (rest.paid !== undefined) data.paid = rest.paid;
      if (rest.colorHex !== undefined) data.colorHex = rest.colorHex;
      if (rest.visibleToEmployee !== undefined)
        data.visibleToEmployee = rest.visibleToEmployee;

      if (Object.keys(data).length === 0) {
        return prisma.leaveType.findUniqueOrThrow({ where: { id } });
      }

      const row = await prisma.leaveType.update({
        where: { id },
        data,
      });
      await safeCreateAuditLog({
        userId: ctx.user.id,
        action: AuditAction.UPDATE,
        entityType: "LeaveType",
        entityId: row.id,
        metadata: {},
      });
      return row;
    }),

  countLeaveRequestsForLeaveType: adminProcedure
    .input(z.object({ leaveTypeId: z.string().uuid() }))
    .query(async ({ input }) => {
      return prisma.leaveRequest.count({
        where: { leaveTypeId: input.leaveTypeId },
      });
    }),

  deleteLeaveType: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const count = await prisma.leaveRequest.count({
        where: { leaveTypeId: input.id },
      });
      if (count > 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Cannot delete a leave type that has requests.",
        });
      }
      await prisma.leaveType.delete({ where: { id: input.id } });
      await safeCreateAuditLog({
        userId: ctx.user.id,
        action: AuditAction.DELETE,
        entityType: "LeaveType",
        entityId: input.id,
        metadata: {},
      });
      return { ok: true as const };
    }),

  listPublicHolidays: protectedProcedure.query(async () => {
    return prisma.publicHoliday.findMany({
      orderBy: { date: "asc" },
    });
  }),

  createPublicHoliday: adminProcedure
    .input(
      z.object({
        date: z.coerce.date(),
        name: z.string().min(1),
      })
    )
    .mutation(async ({ input }) => {
      const d = startOfDay(input.date);
      return prisma.publicHoliday.create({
        data: { date: d, name: input.name },
      });
    }),

  deletePublicHoliday: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ input }) => {
      await prisma.publicHoliday.delete({ where: { id: input.id } });
      return { ok: true as const };
    }),

  /** Spec alias: leaveRequests.list */
  listLeaveRequests: adminProcedure
    .input(
      z.object({
        status: z.nativeEnum(LeaveRequestStatus).optional(),
        dateFrom: z.coerce.date().optional(),
        dateTo: z.coerce.date().optional(),
        departmentId: z.string().uuid().optional(),
        leaveTypeId: z.string().uuid().optional(),
        employeeSearch: z.string().optional(),
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(100).default(20),
      })
    )
    .query(async ({ input }) => {
      const skip = (input.page - 1) * input.pageSize;
      const search = input.employeeSearch?.trim();

      const where: Prisma.LeaveRequestWhereInput = {};

      if (input.status) where.status = input.status;
      if (input.leaveTypeId) where.leaveTypeId = input.leaveTypeId;

      const rangeAnd: Prisma.LeaveRequestWhereInput[] = [];
      if (input.dateFrom && input.dateTo) {
        rangeAnd.push({
          startDate: { lte: input.dateTo },
          endDate: { gte: input.dateFrom },
        });
      } else if (input.dateFrom) {
        rangeAnd.push({ endDate: { gte: input.dateFrom } });
      } else if (input.dateTo) {
        rangeAnd.push({ startDate: { lte: input.dateTo } });
      }
      if (rangeAnd.length > 0) {
        where.AND = rangeAnd;
      }

      const employeeFilter: Prisma.EmployeeWhereInput = {};
      if (input.departmentId) {
        employeeFilter.departmentId = input.departmentId;
      }
      if (search) {
        employeeFilter.OR = [
          { firstName: { contains: search, mode: "insensitive" } },
          { lastName: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
          { employeeCode: { contains: search, mode: "insensitive" } },
        ];
      }
      if (Object.keys(employeeFilter).length > 0) {
        where.employee = employeeFilter;
      }

      const [items, total] = await Promise.all([
        prisma.leaveRequest.findMany({
          where,
          skip,
          take: input.pageSize,
          orderBy: { createdAt: "desc" },
          include: {
            employee: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                avatarUrl: true,
                email: true,
                department: { select: { id: true, name: true } },
              },
            },
            leaveType: true,
            approvedBy: {
              select: {
                id: true,
                email: true,
                employee: {
                  select: { firstName: true, lastName: true },
                },
              },
            },
          },
        }),
        prisma.leaveRequest.count({ where }),
      ]);

      return { items, total, page: input.page, pageSize: input.pageSize };
    }),

  /** Spec alias: leaveRequests.byId */
  getLeaveRequestById: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ input }) => {
      const row = await prisma.leaveRequest.findUnique({
        where: { id: input.id },
        include: {
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatarUrl: true,
              email: true,
              department: { select: { id: true, name: true } },
            },
          },
          leaveType: true,
          approvedBy: {
            select: {
              id: true,
              email: true,
              employee: { select: { firstName: true, lastName: true } },
            },
          },
        },
      });
      if (!row) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Leave request not found",
        });
      }
      const approverLabel = row.approvedBy?.employee
        ? `${row.approvedBy.employee.firstName} ${row.approvedBy.employee.lastName}`
        : row.approvedBy?.email ?? null;
      return { ...row, approverLabel };
    }),

  approveLeaveRequest: adminProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        comment: z.string().max(2000).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const row = await prisma.leaveRequest.findUnique({
        where: { id: input.id },
      });
      if (!row || row.status !== LeaveRequestStatus.PENDING) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Request not pending.",
        });
      }
      const updated = await prisma.leaveRequest.update({
        where: { id: input.id },
        data: {
          status: LeaveRequestStatus.APPROVED,
          approvedById: ctx.user.id,
          approverNote: input.comment ?? null,
        },
        include: { leaveType: { select: { name: true } } },
      });
      await safeCreateAuditLog({
        userId: ctx.user.id,
        action: AuditAction.APPROVE,
        entityType: "LeaveRequest",
        entityId: input.id,
        metadata: {},
      });
      await notifyLeaveEmployee(row.employeeId, {
        type: NOTIFICATION_TYPES.LEAVE_APPROVED,
        title: "Leave approved",
        message: `Your ${updated.leaveType.name} request was approved.${
          input.comment ? ` Note: ${input.comment}` : ""
        }`,
        linkUrl: "/me/leave",
        entityType: "LeaveRequest",
        entityId: input.id,
        actorId: ctx.user.id,
      });
      return updated;
    }),

  rejectLeaveRequest: adminProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        comment: z.string().max(2000).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const row = await prisma.leaveRequest.findUnique({
        where: { id: input.id },
      });
      if (!row || row.status !== LeaveRequestStatus.PENDING) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Request not pending.",
        });
      }
      const updated = await prisma.leaveRequest.update({
        where: { id: input.id },
        data: {
          status: LeaveRequestStatus.REJECTED,
          approvedById: ctx.user.id,
          approverNote: input.comment ?? null,
        },
        include: { leaveType: { select: { name: true } } },
      });
      await safeCreateAuditLog({
        userId: ctx.user.id,
        action: AuditAction.REJECT,
        entityType: "LeaveRequest",
        entityId: input.id,
        metadata: {},
      });
      await notifyLeaveEmployee(row.employeeId, {
        type: NOTIFICATION_TYPES.LEAVE_REJECTED,
        title: "Leave request declined",
        message: `Your ${updated.leaveType.name} request was not approved.${
          input.comment ? ` Reason: ${input.comment}` : ""
        }`,
        linkUrl: "/me/leave",
        entityType: "LeaveRequest",
        entityId: input.id,
        actorId: ctx.user.id,
      });
      return updated;
    }),

  bulkApproveLeaveRequests: adminProcedure
    .input(
      z.object({
        ids: z.array(z.string().uuid()).min(1).max(50),
        comment: z.string().max(2000).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const pending = await prisma.leaveRequest.findMany({
        where: {
          id: { in: input.ids },
          status: LeaveRequestStatus.PENDING,
        },
        select: { id: true },
      });
      const ids = pending.map((p) => p.id);
      if (!ids.length) return { updated: 0 };

      const rows = await prisma.leaveRequest.findMany({
        where: { id: { in: ids } },
        select: { id: true, employeeId: true, leaveType: { select: { name: true } } },
      });

      await prisma.$transaction(async (tx) => {
        await tx.leaveRequest.updateMany({
          where: { id: { in: ids } },
          data: {
            status: LeaveRequestStatus.APPROVED,
            approvedById: ctx.user.id,
            approverNote: input.comment ?? null,
          },
        });
        for (const id of ids) {
          await safeCreateAuditLogInTransaction(tx, {
            userId: ctx.user.id,
            action: AuditAction.APPROVE,
            entityType: "LeaveRequest",
            entityId: id,
            metadata: { bulk: true },
          });
        }
      });

      for (const r of rows) {
        await notifyLeaveEmployee(r.employeeId, {
          type: NOTIFICATION_TYPES.LEAVE_APPROVED,
          title: "Leave approved",
          message: `Your ${r.leaveType.name} request was approved (bulk).${
            input.comment ? ` Note: ${input.comment}` : ""
          }`,
          linkUrl: "/me/leave",
          entityType: "LeaveRequest",
          entityId: r.id,
          actorId: ctx.user.id,
        });
      }

      return { updated: ids.length };
    }),

  bulkRejectLeaveRequests: adminProcedure
    .input(
      z.object({
        ids: z.array(z.string().uuid()).min(1).max(50),
        comment: z.string().max(2000).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const pending = await prisma.leaveRequest.findMany({
        where: {
          id: { in: input.ids },
          status: LeaveRequestStatus.PENDING,
        },
        select: {
          id: true,
          employeeId: true,
          leaveType: { select: { name: true } },
        },
      });
      const ids = pending.map((p) => p.id);
      if (!ids.length) return { updated: 0 };

      await prisma.$transaction(async (tx) => {
        await tx.leaveRequest.updateMany({
          where: { id: { in: ids } },
          data: {
            status: LeaveRequestStatus.REJECTED,
            approvedById: ctx.user.id,
            approverNote: input.comment ?? null,
          },
        });
        for (const id of ids) {
          await safeCreateAuditLogInTransaction(tx, {
            userId: ctx.user.id,
            action: AuditAction.REJECT,
            entityType: "LeaveRequest",
            entityId: id,
            metadata: { bulk: true },
          });
        }
      });

      for (const r of pending) {
        await notifyLeaveEmployee(r.employeeId, {
          type: NOTIFICATION_TYPES.LEAVE_REJECTED,
          title: "Leave request declined",
          message: `Your ${r.leaveType.name} request was not approved (bulk).${
            input.comment ? ` Reason: ${input.comment}` : ""
          }`,
          linkUrl: "/me/leave",
          entityType: "LeaveRequest",
          entityId: r.id,
          actorId: ctx.user.id,
        });
      }

      return { updated: ids.length };
    }),

  calendarEvents: adminProcedure
    .input(
      calendarRangeFieldsSchema.extend({
        departmentId: z.string().uuid().optional(),
        managerId: z.string().uuid().optional(),
      })
    )
    .query(async ({ input }) => {
      return loadCalendarLeaveAndHolidays(
        input,
        {
          employee: {
            ...(input.departmentId
              ? { departmentId: input.departmentId }
              : {}),
            ...(input.managerId ? { managerId: input.managerId } : {}),
          },
        },
        "team"
      );
    }),

  /** Employee portal: same shape as calendarEvents, scoped to the signed-in employee. */
  myCalendarEvents: protectedProcedure
    .input(calendarRangeFieldsSchema)
    .query(async ({ ctx, input }) => {
      const emp = await requireEmployee(ctx.user.id);
      return loadCalendarLeaveAndHolidays(
        input,
        { employeeId: emp.id },
        "self"
      );
    }),

  listManagersForFilter: adminProcedure.query(async () => {
    return prisma.employee.findMany({
      where: { user: { role: "MANAGER" } },
      select: { id: true, firstName: true, lastName: true },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    });
  }),

  getMyLeaveBalance: protectedProcedure.query(async ({ ctx }) => {
    const emp = await requireEmployee(ctx.user.id);
    return balancesPayloadForEmployee(emp.id);
  }),

  getLeaveBalanceByEmployee: adminProcedure
    .input(z.object({ employeeId: z.string().uuid() }))
    .query(async ({ input }) => {
      const exists = await prisma.employee.findUnique({
        where: { id: input.employeeId },
        select: { id: true },
      });
      if (!exists) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Employee not found",
        });
      }
      return balancesPayloadForEmployee(input.employeeId);
    }),

  listMyLeaveRequests: protectedProcedure.query(async ({ ctx }) => {
    const emp = await requireEmployee(ctx.user.id);
    return prisma.leaveRequest.findMany({
      where: { employeeId: emp.id },
      orderBy: { createdAt: "desc" },
      include: { leaveType: true },
    });
  }),

  createMyLeaveRequest: protectedProcedure
    .input(
      z.object({
        leaveTypeId: z.string().uuid(),
        startDate: z.coerce.date(),
        endDate: z.coerce.date(),
        reason: z.string().max(5000).optional(),
        certUrl: z.string().min(1).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const emp = await requireEmployee(ctx.user.id);
      const holidaySet = await loadHolidayDateSet();
      validateRangeNoBlockedEndpoints(
        input.startDate,
        input.endDate,
        holidaySet
      );

      const workingDays = countWorkingDays(
        input.startDate,
        input.endDate,
        holidaySet
      );
      if (workingDays <= 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "No working days in the selected range.",
        });
      }

      const leaveType = await prisma.leaveType.findUnique({
        where: { id: input.leaveTypeId },
      });
      if (!leaveType || !leaveType.visibleToEmployee) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Invalid leave type.",
        });
      }

      const used = await sumUsedDaysForType(emp.id, leaveType.id, [
        LeaveRequestStatus.APPROVED,
      ]);
      const pending = await sumUsedDaysForType(emp.id, leaveType.id, [
        LeaveRequestStatus.PENDING,
      ]);
      const total = Number(leaveType.annualAllowance);
      const available = total - used - pending;
      if (workingDays > available) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Insufficient leave balance for this type.",
        });
      }

      if (leaveType.requiresCert && workingDays > 3) {
        if (!input.certUrl?.trim()) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              "A medical certificate is required for this leave when longer than 3 working days.",
          });
        }
      }

      const start = startOfDay(input.startDate);
      const end = startOfDay(input.endDate);

      const overlap = await prisma.leaveRequest.findFirst({
        where: {
          employeeId: emp.id,
          status: {
            in: [LeaveRequestStatus.PENDING, LeaveRequestStatus.APPROVED],
          },
          startDate: { lte: end },
          endDate: { gte: start },
        },
        select: { id: true },
      });
      if (overlap) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "These dates overlap another pending or approved leave request.",
        });
      }

      const row = await prisma.leaveRequest.create({
        data: {
          employeeId: emp.id,
          leaveTypeId: leaveType.id,
          startDate: start,
          endDate: end,
          workingDays,
          reason: input.reason ?? null,
          certUrl: input.certUrl ?? null,
          status: leaveType.requiresApproval
            ? LeaveRequestStatus.PENDING
            : LeaveRequestStatus.APPROVED,
          approvedById: null,
        },
      });

      await safeCreateAuditLog({
        userId: ctx.user.id,
        action: AuditAction.CREATE,
        entityType: "LeaveRequest",
        entityId: row.id,
        metadata: {},
      });

      if (row.status === LeaveRequestStatus.PENDING && leaveType.requiresApproval) {
        const mgrEmp = await prisma.employee.findUnique({
          where: { id: emp.id },
          select: {
            managerId: true,
            firstName: true,
            lastName: true,
          },
        });
        if (mgrEmp?.managerId) {
          const mgr = await prisma.employee.findUnique({
            where: { id: mgrEmp.managerId },
            select: { userId: true },
          });
          if (mgr?.userId) {
            await createNotification({
              userId: mgr.userId,
              type: NOTIFICATION_TYPES.LEAVE_SUBMITTED,
              title: "Leave request submitted",
              message: `${mgrEmp.firstName} ${mgrEmp.lastName} requested ${leaveType.name} (${format(start, "MMM d")} – ${format(end, "MMM d, yyyy")}).`,
              linkUrl: "/time/leave-requests",
              entityType: "LeaveRequest",
              entityId: row.id,
              actorId: ctx.user.id,
            });
          }
        }
      }

      return row;
    }),

  cancelMyLeaveRequest: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const emp = await requireEmployee(ctx.user.id);
      const row = await prisma.leaveRequest.findFirst({
        where: { id: input.id, employeeId: emp.id },
        include: {
          leaveType: { select: { name: true } },
          employee: {
            select: {
              managerId: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      });
      if (!row || row.status !== LeaveRequestStatus.PENDING) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Only pending requests can be cancelled.",
        });
      }
      const updated = await prisma.leaveRequest.update({
        where: { id: input.id },
        data: { status: LeaveRequestStatus.CANCELLED },
      });
      await safeCreateAuditLog({
        userId: ctx.user.id,
        action: AuditAction.UPDATE,
        entityType: "LeaveRequest",
        entityId: input.id,
        metadata: { status: "CANCELLED" },
      });

      if (row.employee.managerId) {
        const mgr = await prisma.employee.findUnique({
          where: { id: row.employee.managerId },
          select: { userId: true },
        });
        if (mgr?.userId) {
          await createNotification({
            userId: mgr.userId,
            type: NOTIFICATION_TYPES.LEAVE_CANCELLED,
            title: "Leave request cancelled",
            message: `${row.employee.firstName} ${row.employee.lastName} cancelled their ${row.leaveType.name} request (${format(row.startDate, "MMM d")} – ${format(row.endDate, "MMM d, yyyy")}).`,
            linkUrl: "/time/leave-requests",
            entityType: "LeaveRequest",
            entityId: input.id,
            actorId: ctx.user.id,
          });
        }
      }

      return updated;
    }),

  listAttendance: adminProcedure
    .input(
      z.object({
        dateFrom: z.coerce.date().optional(),
        dateTo: z.coerce.date().optional(),
        departmentId: z.string().uuid().optional(),
        employeeSearch: z.string().optional(),
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(100).default(50),
      })
    )
    .query(async ({ input }) => {
      const skip = (input.page - 1) * input.pageSize;
      const search = input.employeeSearch?.trim();

      const where: Prisma.AttendanceRecordWhereInput = {};
      if (input.dateFrom || input.dateTo) {
        where.date = {};
        if (input.dateFrom)
          (where.date as Prisma.DateTimeFilter).gte = startOfDay(
            input.dateFrom
          );
        if (input.dateTo)
          (where.date as Prisma.DateTimeFilter).lte = startOfDay(input.dateTo);
      }
      const empWhere: Prisma.EmployeeWhereInput = {};
      if (input.departmentId) empWhere.departmentId = input.departmentId;
      if (search) {
        empWhere.OR = [
          { firstName: { contains: search, mode: "insensitive" } },
          { lastName: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
        ];
      }
      if (Object.keys(empWhere).length > 0) {
        where.employee = empWhere;
      }

      const [items, total] = await Promise.all([
        prisma.attendanceRecord.findMany({
          where,
          skip,
          take: input.pageSize,
          orderBy: [{ date: "desc" }, { employee: { lastName: "asc" } }],
          include: {
            employee: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                avatarUrl: true,
                email: true,
              },
            },
          },
        }),
        prisma.attendanceRecord.count({ where }),
      ]);

      return { items, total, page: input.page, pageSize: input.pageSize };
    }),

  listAttendanceForExport: adminProcedure
    .input(
      z.object({
        dateFrom: z.coerce.date().optional(),
        dateTo: z.coerce.date().optional(),
        departmentId: z.string().uuid().optional(),
        employeeSearch: z.string().optional(),
      })
    )
    .query(async ({ input }) => {
      const search = input.employeeSearch?.trim();
      const where: Prisma.AttendanceRecordWhereInput = {};
      if (input.dateFrom || input.dateTo) {
        where.date = {};
        if (input.dateFrom)
          (where.date as Prisma.DateTimeFilter).gte = startOfDay(
            input.dateFrom
          );
        if (input.dateTo)
          (where.date as Prisma.DateTimeFilter).lte = startOfDay(input.dateTo);
      }
      const empWhere: Prisma.EmployeeWhereInput = {};
      if (input.departmentId) empWhere.departmentId = input.departmentId;
      if (search) {
        empWhere.OR = [
          { firstName: { contains: search, mode: "insensitive" } },
          { lastName: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
        ];
      }
      if (Object.keys(empWhere).length > 0) {
        where.employee = empWhere;
      }
      return prisma.attendanceRecord.findMany({
        where,
        orderBy: [{ date: "desc" }],
        include: {
          employee: {
            select: { firstName: true, lastName: true, email: true },
          },
        },
      });
    }),

  upsertAttendance: adminProcedure
    .input(
      z.object({
        employeeId: z.string().uuid(),
        date: z.coerce.date(),
        clockIn: z.string().regex(/^\d{2}:\d{2}$/).optional(),
        clockOut: z.string().regex(/^\d{2}:\d{2}$/).optional(),
        hoursWorked: z.number().nonnegative().optional(),
        notes: z.string().max(2000).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const day = startOfDay(input.date);

      function combine(hhmm: string) {
        const [h, m] = hhmm.split(":").map(Number);
        const d = new Date(day);
        d.setHours(h, m, 0, 0);
        return d;
      }

      let clockIn: Date | null = null;
      let clockOut: Date | null = null;
      if (input.clockIn) clockIn = combine(input.clockIn);
      if (input.clockOut) clockOut = combine(input.clockOut);

      let hours = input.hoursWorked ?? null;
      if (hours == null && clockIn && clockOut) {
        hours = hoursBetween(clockIn, clockOut);
      }

      const row = await prisma.attendanceRecord.upsert({
        where: {
          employeeId_date: { employeeId: input.employeeId, date: day },
        },
        create: {
          employeeId: input.employeeId,
          date: day,
          clockIn,
          clockOut,
          hoursWorked: hours ?? undefined,
          notes: input.notes ?? null,
          source: "MANUAL",
        },
        update: {
          clockIn,
          clockOut,
          hoursWorked: hours ?? undefined,
          notes: input.notes ?? null,
        },
      });

      await safeCreateAuditLog({
        userId: ctx.user.id,
        action: AuditAction.UPDATE,
        entityType: "AttendanceRecord",
        entityId: row.id,
        metadata: {},
      });

      return row;
    }),

  listTeamPendingLeaveRequests: managerProcedure.query(async ({ ctx }) => {
    const mgrId = await requireManagerEmployeeId(ctx.user.id);
    const ids = await directReportIds(mgrId);
    if (!ids.length) return [];
    return prisma.leaveRequest.findMany({
      where: {
        status: LeaveRequestStatus.PENDING,
        employeeId: { in: ids },
      },
      orderBy: { createdAt: "asc" },
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
            email: true,
            department: { select: { name: true } },
          },
        },
        leaveType: true,
      },
    });
  }),

  approveTeamLeaveRequest: managerProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        comment: z.string().max(2000).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const mgrId = await requireManagerEmployeeId(ctx.user.id);
      const row = await prisma.leaveRequest.findFirst({
        where: {
          id: input.id,
          status: LeaveRequestStatus.PENDING,
          employee: { managerId: mgrId },
        },
      });
      if (!row) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Request not found or not pending.",
        });
      }
      const updated = await prisma.leaveRequest.update({
        where: { id: input.id },
        data: {
          status: LeaveRequestStatus.APPROVED,
          approvedById: ctx.user.id,
          approverNote: input.comment ?? null,
        },
        include: { leaveType: { select: { name: true } } },
      });
      await safeCreateAuditLog({
        userId: ctx.user.id,
        action: AuditAction.APPROVE,
        entityType: "LeaveRequest",
        entityId: input.id,
        metadata: { scope: "team" },
      });
      await notifyLeaveEmployee(row.employeeId, {
        type: NOTIFICATION_TYPES.LEAVE_APPROVED,
        title: "Leave approved",
        message: `Your ${updated.leaveType.name} request was approved by your manager.${
          input.comment ? ` Note: ${input.comment}` : ""
        }`,
        linkUrl: "/me/leave",
        entityType: "LeaveRequest",
        entityId: input.id,
        actorId: ctx.user.id,
      });
      return updated;
    }),

  rejectTeamLeaveRequest: managerProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        comment: z.string().max(2000).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const mgrId = await requireManagerEmployeeId(ctx.user.id);
      const row = await prisma.leaveRequest.findFirst({
        where: {
          id: input.id,
          status: LeaveRequestStatus.PENDING,
          employee: { managerId: mgrId },
        },
      });
      if (!row) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Request not found or not pending.",
        });
      }
      const updated = await prisma.leaveRequest.update({
        where: { id: input.id },
        data: {
          status: LeaveRequestStatus.REJECTED,
          approvedById: ctx.user.id,
          approverNote: input.comment ?? null,
        },
        include: { leaveType: { select: { name: true } } },
      });
      await safeCreateAuditLog({
        userId: ctx.user.id,
        action: AuditAction.REJECT,
        entityType: "LeaveRequest",
        entityId: input.id,
        metadata: { scope: "team" },
      });
      await notifyLeaveEmployee(row.employeeId, {
        type: NOTIFICATION_TYPES.LEAVE_REJECTED,
        title: "Leave request declined",
        message: `Your ${updated.leaveType.name} request was not approved by your manager.${
          input.comment ? ` Reason: ${input.comment}` : ""
        }`,
        linkUrl: "/me/leave",
        entityType: "LeaveRequest",
        entityId: input.id,
        actorId: ctx.user.id,
      });
      return updated;
    }),

  bulkApproveTeamLeaveRequests: managerProcedure
    .input(
      z.object({
        ids: z.array(z.string().uuid()).min(1).max(50),
        comment: z.string().max(2000).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const mgrId = await requireManagerEmployeeId(ctx.user.id);
      const reportIds = await directReportIds(mgrId);
      if (!reportIds.length) return { updated: 0 };

      const pending = await prisma.leaveRequest.findMany({
        where: {
          id: { in: input.ids },
          status: LeaveRequestStatus.PENDING,
          employeeId: { in: reportIds },
        },
        select: { id: true },
      });
      const ids = pending.map((p) => p.id);
      if (!ids.length) return { updated: 0 };

      await prisma.$transaction(async (tx) => {
        await tx.leaveRequest.updateMany({
          where: { id: { in: ids } },
          data: {
            status: LeaveRequestStatus.APPROVED,
            approvedById: ctx.user.id,
            approverNote: input.comment ?? null,
          },
        });
        for (const id of ids) {
          await safeCreateAuditLogInTransaction(tx, {
            userId: ctx.user.id,
            action: AuditAction.APPROVE,
            entityType: "LeaveRequest",
            entityId: id,
            metadata: { bulk: true, scope: "team" },
          });
        }
      });

      const notifyRows = await prisma.leaveRequest.findMany({
        where: { id: { in: ids } },
        select: {
          id: true,
          employeeId: true,
          leaveType: { select: { name: true } },
        },
      });
      for (const r of notifyRows) {
        await notifyLeaveEmployee(r.employeeId, {
          type: NOTIFICATION_TYPES.LEAVE_APPROVED,
          title: "Leave approved",
          message: `Your ${r.leaveType.name} request was approved by your manager (bulk).${
            input.comment ? ` Note: ${input.comment}` : ""
          }`,
          linkUrl: "/me/leave",
          entityType: "LeaveRequest",
          entityId: r.id,
          actorId: ctx.user.id,
        });
      }

      return { updated: ids.length };
    }),
});
