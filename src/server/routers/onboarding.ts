import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { addDays, isBefore, startOfDay } from "date-fns";
import {
  AuditAction,
  EmployeeOnboardingTaskStatus,
  OnboardingTaskAssigneeType,
  OnboardingTaskType,
  Prisma,
} from "@prisma/client";
import {
  createTRPCRouter,
  adminProcedure,
  managerProcedure,
  employeeProcedure,
} from "@/server/trpc";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/create-notification";
import { materializeEmployeeOnboardingTasks } from "@/lib/onboarding-materialize";
import {
  markOnboardingCompletionComplete,
  markOnboardingCompletionsForCompletedSnapshots,
} from "@/lib/onboarding-completion-sync";
import { safeCreateAuditLog } from "@/lib/safe-audit-log";
import { sendTriggerEmail } from "@/lib/email/send-transactional";

const metaSchema = z.record(z.string(), z.unknown()).optional().nullable();

const taskInputSchema = z.object({
  taskName: z.string().min(1),
  description: z.string().optional().nullable(),
  assigneeType: z.nativeEnum(OnboardingTaskAssigneeType),
  dueDayOffset: z.number().int(),
  taskType: z.nativeEnum(OnboardingTaskType),
  required: z.boolean(),
  reminderDays: z.number().int().min(0).default(0),
  meta: metaSchema,
});

function progressPayload(tasks: { status: EmployeeOnboardingTaskStatus }[]) {
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === "COMPLETE").length;
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  return { total, done, pct };
}

function dueDateForTask(startDate: Date, dueDayOffset: number) {
  return startOfDay(addDays(startDate, dueDayOffset));
}

async function getEmployeeForUser(userId: string) {
  return prisma.employee.findUnique({
    where: { userId },
    include: {
      employeeOnboardingTasks: { take: 1, select: { id: true } },
    },
  });
}

async function ensureMaterialized(employeeId: string) {
  const emp = await prisma.employee.findUnique({
    where: { id: employeeId },
    include: {
      employeeOnboardingTasks: { take: 1, select: { id: true } },
    },
  });
  if (!emp) return null;
  if (emp.employeeOnboardingTasks.length > 0) return emp;
  const raw = emp.onboardingProgress as { workflowId?: string } | null;
  const wfId = raw?.workflowId;
  if (!wfId) return emp;
  await prisma.$transaction(async (tx) => {
    await materializeEmployeeOnboardingTasks(tx, employeeId, wfId);
  });
  return prisma.employee.findUnique({ where: { id: employeeId } });
}

async function assertManagerOrAdminCanAccessEmployee(
  user: { id: string; role: string },
  employeeId: string
) {
  const e = await prisma.employee.findUnique({
    where: { id: employeeId },
    select: { id: true, managerId: true },
  });
  if (!e) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Employee not found" });
  }
  if (user.role === "admin") return e;
  if (user.role === "manager") {
    const me = await prisma.employee.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });
    if (!me || e.managerId !== me.id) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "You can only manage your direct reports.",
      });
    }
    return e;
  }
  throw new TRPCError({ code: "FORBIDDEN" });
}

async function assignEmployeeOnboardingWorkflowCore(input: {
  employeeId: string;
  workflowId: string;
  actorUserId: string;
}) {
  const { employeeId, workflowId, actorUserId } = input;
  const workflow = await prisma.onboardingWorkflow.findUnique({
    where: { id: workflowId },
    include: { tasks: { orderBy: { sortOrder: "asc" } } },
  });
  if (!workflow?.active) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Workflow not found or inactive",
    });
  }
  const emp = await prisma.employee.findUnique({
    where: { id: employeeId },
  });
  if (!emp) throw new TRPCError({ code: "NOT_FOUND" });

  await prisma.$transaction(async (tx) => {
    await tx.onboardingTaskCompletion.deleteMany({ where: { employeeId } });
    await tx.employeeOnboardingTask.deleteMany({ where: { employeeId } });
    await tx.employee.update({
      where: { id: employeeId },
      data: {
        onboardingWorkflowId: workflowId,
        onboardingProgress: {
          workflowId,
        } as Prisma.InputJsonValue,
      },
    });
    if (workflow.tasks.length) {
      await tx.onboardingTaskCompletion.createMany({
        data: workflow.tasks.map((task) => ({
          employeeId,
          taskId: task.id,
          completed: false,
        })),
        skipDuplicates: true,
      });
    }
    await materializeEmployeeOnboardingTasks(tx, employeeId, workflowId);
  });

  await markOnboardingCompletionsForCompletedSnapshots(employeeId);

  await safeCreateAuditLog({
    userId: actorUserId,
    action: AuditAction.UPDATE,
    entityType: "Employee",
    entityId: employeeId,
    metadata: {
      onboardingWorkflowAssigned: workflowId,
    } as Prisma.InputJsonValue,
  });

  return { ok: true as const };
}

async function getEmployeeOnboardingForProfile(employeeId: string) {
  let emp = await prisma.employee.findUnique({
    where: { id: employeeId },
    select: {
      id: true,
      startDate: true,
      onboardingProgress: true,
      onboardingWorkflowId: true,
      employeeOnboardingTasks: {
        orderBy: { sortOrder: "asc" },
      },
    },
  });
  if (!emp) return null;

  const wfRaw = emp.onboardingProgress as { workflowId?: string } | null;
  let workflowId = wfRaw?.workflowId ?? emp.onboardingWorkflowId ?? null;

  if (workflowId && emp.employeeOnboardingTasks.length === 0) {
    await prisma.$transaction((tx) =>
      materializeEmployeeOnboardingTasks(tx, employeeId, workflowId!)
    );
    emp = await prisma.employee.findUnique({
      where: { id: employeeId },
      select: {
        id: true,
        startDate: true,
        onboardingProgress: true,
        onboardingWorkflowId: true,
        employeeOnboardingTasks: { orderBy: { sortOrder: "asc" } },
      },
    });
    if (!emp) return null;
  }

  if (!workflowId && emp.employeeOnboardingTasks.length === 0) {
    return {
      assigned: false as const,
      workflow: null as { id: string; name: string | null } | null,
      tasks: [] as {
        id: string;
        taskName: string;
        description: string | null;
        status: EmployeeOnboardingTaskStatus;
        completedAt: Date | null;
        dueDate: Date;
        overdue: boolean;
      }[],
      completedCount: 0,
      totalCount: 0,
      progressPercent: 0,
    };
  }

  let workflowName: string | null = null;
  if (workflowId) {
    const w = await prisma.onboardingWorkflow.findUnique({
      where: { id: workflowId },
      select: { name: true },
    });
    workflowName = w?.name ?? null;
  } else if (emp.employeeOnboardingTasks[0]?.workflowTaskId) {
    const wt = await prisma.onboardingTask.findFirst({
      where: { id: emp.employeeOnboardingTasks[0].workflowTaskId },
      select: {
        workflowId: true,
        workflow: { select: { name: true } },
      },
    });
    workflowId = wt?.workflowId ?? null;
    workflowName = wt?.workflow.name ?? null;
  }

  const { total, done, pct } = progressPayload(emp.employeeOnboardingTasks);
  const today = startOfDay(new Date());
  const tasks = emp.employeeOnboardingTasks.map((t) => {
    const dueDate = dueDateForTask(emp.startDate, t.dueDayOffset);
    const overdue =
      t.status === EmployeeOnboardingTaskStatus.PENDING && isBefore(dueDate, today);
    return {
      id: t.id,
      taskName: t.taskName,
      description: t.description,
      status: t.status,
      completedAt: t.completedAt,
      dueDate,
      overdue,
    };
  });

  return {
    assigned: true as const,
    workflow:
      workflowId != null && workflowId !== ""
        ? { id: workflowId, name: workflowName }
        : null,
    tasks,
    completedCount: done,
    totalCount: total,
    progressPercent: pct,
  };
}

async function employeeCountUsingWorkflow(workflowId: string): Promise<number> {
  const rows = await prisma.employee.findMany({
    where: { onboardingProgress: { not: Prisma.JsonNull } },
    select: { onboardingProgress: true },
  });
  return rows.filter(
    (r) =>
      (r.onboardingProgress as { workflowId?: string } | null)?.workflowId ===
      workflowId
  ).length;
}

async function buildTrackerDetailPayload(employeeId: string) {
  let e = await prisma.employee.findUnique({
    where: { id: employeeId },
    include: {
      employeeOnboardingTasks: { orderBy: { dueDayOffset: "asc" } },
      department: { select: { name: true } },
    },
  });
  if (!e) throw new TRPCError({ code: "NOT_FOUND" });
  if (e.employeeOnboardingTasks.length === 0) {
    const wfId = (e.onboardingProgress as { workflowId?: string } | null)
      ?.workflowId;
    if (wfId) {
      await prisma.$transaction((tx) =>
        materializeEmployeeOnboardingTasks(tx, e!.id, wfId)
      );
      e = await prisma.employee.findUnique({
        where: { id: employeeId },
        include: {
          employeeOnboardingTasks: { orderBy: { dueDayOffset: "asc" } },
          department: { select: { name: true } },
        },
      });
    }
  }
  if (!e?.employeeOnboardingTasks.length) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "No onboarding tasks for this employee",
    });
  }
  const wfRaw = e.onboardingProgress as { workflowId?: string } | null;
  let workflowName: string | null = null;
  if (wfRaw?.workflowId) {
    const w = await prisma.onboardingWorkflow.findUnique({
      where: { id: wfRaw.workflowId },
      select: { name: true },
    });
    workflowName = w?.name ?? null;
  }
  const today = startOfDay(new Date());
  const tasks = e.employeeOnboardingTasks.map((t) => {
    const due = dueDateForTask(e.startDate, t.dueDayOffset);
    const overdue = t.status === "PENDING" && isBefore(due, today);
    return {
      ...t,
      dueDate: due,
      overdue,
    };
  });
  const { total, done, pct } = progressPayload(e.employeeOnboardingTasks);
  return {
    employee: {
      id: e.id,
      firstName: e.firstName,
      lastName: e.lastName,
      preferredName: e.preferredName,
      avatarUrl: e.avatarUrl,
      startDate: e.startDate,
      departmentName: e.department.name,
      userId: e.userId,
    },
    workflowId: wfRaw?.workflowId ?? null,
    workflowName,
    completionPercent: pct,
    completedTasks: done,
    totalTasks: total,
    tasks,
  };
}

async function buildMyOnboardingData(userId: string) {
  const base = await getEmployeeForUser(userId);
  if (!base) throw new TRPCError({ code: "NOT_FOUND" });
  const emp = await ensureMaterialized(base.id);
  if (!emp) throw new TRPCError({ code: "NOT_FOUND" });

  const full = await prisma.employee.findUnique({
    where: { id: emp.id },
    include: {
      employeeOnboardingTasks: { orderBy: { dueDayOffset: "asc" } },
      department: { select: { name: true } },
    },
  });
  if (!full) throw new TRPCError({ code: "NOT_FOUND" });

  const companyMessage =
    process.env.COMPANY_ONBOARDING_MESSAGE?.trim() ||
    "We are glad you are here. Complete the tasks below before your start date where noted.";

  const tasks = full.employeeOnboardingTasks.map((t) => {
    const due = dueDateForTask(full.startDate, t.dueDayOffset);
    const today = startOfDay(new Date());
    const overdue = t.status === "PENDING" && isBefore(due, today);
    const meta = t.meta as { signUrl?: string } | null;
    return {
      id: t.id,
      taskName: t.taskName,
      description: t.description,
      assigneeType: t.assigneeType,
      dueDayOffset: t.dueDayOffset,
      taskType: t.taskType,
      required: t.required,
      status: t.status,
      completedAt: t.completedAt,
      resultData: t.resultData,
      dueDate: due,
      overdue,
      signUrl: meta?.signUrl ?? null,
    };
  });

  const { total, done, pct } = progressPayload(full.employeeOnboardingTasks);

  return {
    employee: {
      firstName: full.firstName,
      lastName: full.lastName,
      preferredName: full.preferredName,
      startDate: full.startDate,
      departmentName: full.department.name,
    },
    companyMessage,
    tasks,
    completionPercent: pct,
    completedTasks: done,
    totalTasks: total,
  };
}

const onboardingWorkflowsRouter = createTRPCRouter({
  list: adminProcedure.query(() =>
    prisma.onboardingWorkflow.findMany({
      orderBy: { name: "asc" },
      include: {
        department: { select: { id: true, name: true } },
        _count: { select: { tasks: true } },
      },
    })
  ),

  byId: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ input }) => {
      const w = await prisma.onboardingWorkflow.findUnique({
        where: { id: input.id },
        include: {
          department: { select: { id: true, name: true } },
          tasks: { orderBy: { sortOrder: "asc" } },
        },
      });
      if (!w) throw new TRPCError({ code: "NOT_FOUND" });
      return w;
    }),

  create: adminProcedure
    .input(
      z.object({
        name: z.string().min(1),
        departmentId: z.string().uuid().optional().nullable(),
        isDefault: z.boolean().optional(),
        active: z.boolean().optional(),
      })
    )
    .mutation(async ({ input }) => {
      return prisma.$transaction(async (tx) => {
        if (input.isDefault) {
          await tx.onboardingWorkflow.updateMany({ data: { isDefault: false } });
        }
        return tx.onboardingWorkflow.create({
          data: {
            name: input.name.trim(),
            departmentId: input.departmentId ?? null,
            isDefault: input.isDefault ?? false,
            active: input.active ?? true,
          },
        });
      });
    }),

  update: adminProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        name: z.string().min(1).optional(),
        departmentId: z.string().uuid().optional().nullable(),
        isDefault: z.boolean().optional(),
        active: z.boolean().optional(),
      })
    )
    .mutation(async ({ input }) => {
      const { id, ...rest } = input;
      const existing = await prisma.onboardingWorkflow.findUnique({
        where: { id },
      });
      if (!existing) throw new TRPCError({ code: "NOT_FOUND" });

      return prisma.$transaction(async (tx) => {
        if (rest.isDefault === true) {
          await tx.onboardingWorkflow.updateMany({
            where: { NOT: { id } },
            data: { isDefault: false },
          });
        }
        return tx.onboardingWorkflow.update({
          where: { id },
          data: {
            ...(rest.name !== undefined ? { name: rest.name.trim() } : {}),
            ...(rest.departmentId !== undefined
              ? { departmentId: rest.departmentId }
              : {}),
            ...(rest.isDefault !== undefined
              ? { isDefault: rest.isDefault }
              : {}),
            ...(rest.active !== undefined ? { active: rest.active } : {}),
          },
        });
      });
    }),

  delete: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ input }) => {
      const n = await employeeCountUsingWorkflow(input.id);
      if (n > 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `${n} employee(s) are assigned this workflow. Reassign them before deleting.`,
        });
      }
      await prisma.onboardingWorkflow.delete({ where: { id: input.id } });
      return { ok: true as const };
    }),

  duplicate: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ input }) => {
      const src = await prisma.onboardingWorkflow.findUnique({
        where: { id: input.id },
        include: { tasks: { orderBy: { sortOrder: "asc" } } },
      });
      if (!src) throw new TRPCError({ code: "NOT_FOUND" });
      return prisma.$transaction(async (tx) => {
        const copy = await tx.onboardingWorkflow.create({
          data: {
            name: `Copy of ${src.name}`,
            departmentId: src.departmentId,
            isDefault: false,
            active: true,
          },
        });
        for (const t of src.tasks) {
          await tx.onboardingTask.create({
            data: {
              workflowId: copy.id,
              sortOrder: t.sortOrder,
              taskName: t.taskName,
              description: t.description,
              assigneeType: t.assigneeType,
              dueDayOffset: t.dueDayOffset,
              taskType: t.taskType,
              required: t.required,
              reminderDays: t.reminderDays,
              meta:
                t.meta === null
                  ? Prisma.JsonNull
                  : (t.meta as Prisma.InputJsonValue),
            },
          });
        }
        return copy;
      });
    }),
});

const onboardingTasksRouter = createTRPCRouter({
  create: adminProcedure
    .input(
      z.object({
        workflowId: z.string().uuid(),
        data: taskInputSchema,
      })
    )
    .mutation(async ({ input }) => {
      const maxOrder = await prisma.onboardingTask.aggregate({
        where: { workflowId: input.workflowId },
        _max: { sortOrder: true },
      });
      const next = (maxOrder._max.sortOrder ?? -1) + 1;
      return prisma.onboardingTask.create({
        data: {
          workflowId: input.workflowId,
          sortOrder: next,
          taskName: input.data.taskName.trim(),
          description: input.data.description?.trim() || null,
          assigneeType: input.data.assigneeType,
          dueDayOffset: input.data.dueDayOffset,
          taskType: input.data.taskType,
          required: input.data.required,
          reminderDays: input.data.reminderDays,
          meta:
            input.data.meta === undefined || input.data.meta === null
              ? Prisma.JsonNull
              : (input.data.meta as Prisma.InputJsonValue),
        },
      });
    }),

  update: adminProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        data: taskInputSchema.partial(),
      })
    )
    .mutation(async ({ input }) => {
      const t = await prisma.onboardingTask.findUnique({
        where: { id: input.id },
      });
      if (!t) throw new TRPCError({ code: "NOT_FOUND" });
      const d = input.data;
      return prisma.onboardingTask.update({
        where: { id: input.id },
        data: {
          ...(d.taskName !== undefined ? { taskName: d.taskName.trim() } : {}),
          ...(d.description !== undefined
            ? { description: d.description?.trim() || null }
            : {}),
          ...(d.assigneeType !== undefined
            ? { assigneeType: d.assigneeType }
            : {}),
          ...(d.dueDayOffset !== undefined
            ? { dueDayOffset: d.dueDayOffset }
            : {}),
          ...(d.taskType !== undefined ? { taskType: d.taskType } : {}),
          ...(d.required !== undefined ? { required: d.required } : {}),
          ...(d.reminderDays !== undefined
            ? { reminderDays: d.reminderDays }
            : {}),
          ...(d.meta !== undefined
            ? {
                meta:
                  d.meta === null
                    ? Prisma.JsonNull
                    : (d.meta as Prisma.InputJsonValue),
              }
            : {}),
        },
      });
    }),

  delete: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ input }) => {
      await prisma.onboardingTask.delete({ where: { id: input.id } });
      return { ok: true as const };
    }),

  reorder: adminProcedure
    .input(
      z.object({
        workflowId: z.string().uuid(),
        orderedTaskIds: z.array(z.string().uuid()),
      })
    )
    .mutation(async ({ input }) => {
      const tasks = await prisma.onboardingTask.findMany({
        where: { workflowId: input.workflowId },
        select: { id: true },
      });
      const set = new Set(tasks.map((t) => t.id));
      if (input.orderedTaskIds.length !== tasks.length) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Task list mismatch",
        });
      }
      for (const id of input.orderedTaskIds) {
        if (!set.has(id)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Invalid task id for workflow",
          });
        }
      }
      await prisma.$transaction(
        input.orderedTaskIds.map((id, idx) =>
          prisma.onboardingTask.update({
            where: { id },
            data: { sortOrder: idx },
          })
        )
      );
      return { ok: true as const };
    }),
});

function appBaseUrl() {
  return (
    process.env.NEXTAUTH_URL?.replace(/\/$/, "") ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null) ||
    "http://localhost:3000"
  );
}

const onboardingEmployeeRouter = createTRPCRouter({
  trackerList: managerProcedure
    .input(
      z.object({
        search: z.string().optional(),
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(100).default(20),
        departmentId: z.string().uuid().optional(),
        workflowId: z.string().uuid().optional(),
      })
    )
    .query(async ({ input }) => {
      const searchClause = input.search
        ? {
            OR: [
              {
                firstName: {
                  contains: input.search,
                  mode: "insensitive" as const,
                },
              },
              {
                lastName: {
                  contains: input.search,
                  mode: "insensitive" as const,
                },
              },
              { email: { contains: input.search, mode: "insensitive" as const } },
            ],
          }
        : {};

      const workflowClause: Prisma.EmployeeWhereInput | undefined =
        input.workflowId
          ? {
              OR: [
                {
                  employeeOnboardingTasks: {
                    some: {
                      workflowTask: { workflowId: input.workflowId },
                    },
                  },
                },
                {
                  onboardingProgress: {
                    path: ["workflowId"],
                    equals: input.workflowId,
                  },
                },
              ],
            }
          : undefined;

      const where: Prisma.EmployeeWhereInput = {
        AND: [
          {
            OR: [
              { employeeOnboardingTasks: { some: {} } },
              { onboardingProgress: { not: Prisma.JsonNull } },
            ],
          },
          searchClause,
          ...(input.departmentId
            ? [{ departmentId: input.departmentId }]
            : []),
          ...(workflowClause ? [workflowClause] : []),
        ],
      };

      const [total, initialRows] = await Promise.all([
        prisma.employee.count({ where }),
        prisma.employee.findMany({
          where,
          skip: (input.page - 1) * input.pageSize,
          take: input.pageSize,
          orderBy: { startDate: "desc" },
          include: {
            employeeOnboardingTasks: true,
            department: { select: { name: true } },
          },
        }),
      ]);
      let rows = initialRows;

      let rematerialized = false;
      for (const e of rows) {
        if (e.employeeOnboardingTasks.length > 0) continue;
        const wfId = (e.onboardingProgress as { workflowId?: string } | null)
          ?.workflowId;
        if (!wfId) continue;
        await prisma.$transaction((tx) =>
          materializeEmployeeOnboardingTasks(tx, e.id, wfId)
        );
        rematerialized = true;
      }
      if (rematerialized) {
        rows = await prisma.employee.findMany({
          where: { id: { in: rows.map((r) => r.id) } },
          orderBy: { startDate: "desc" },
          include: {
            employeeOnboardingTasks: true,
            department: { select: { name: true } },
          },
        });
      }

      const wfIds = [
        ...new Set(
          rows
            .map(
              (r) =>
                (r.onboardingProgress as { workflowId?: string } | null)
                  ?.workflowId
            )
            .filter((id): id is string => !!id)
        ),
      ];
      const workflows = await prisma.onboardingWorkflow.findMany({
        where: { id: { in: wfIds } },
        select: { id: true, name: true },
      });
      const wfNameById = new Map(workflows.map((w) => [w.id, w.name]));

      const today = startOfDay(new Date());
      return {
        total,
        items: rows.map((e) => {
          const wfRaw = e.onboardingProgress as { workflowId?: string } | null;
          const wfId = wfRaw?.workflowId ?? null;
          const { total: t, done, pct } = progressPayload(
            e.employeeOnboardingTasks
          );
          const overdue = e.employeeOnboardingTasks.filter((task) => {
            if (task.status !== "PENDING") return false;
            const due = dueDateForTask(e.startDate, task.dueDayOffset);
            return isBefore(due, today);
          }).length;
          return {
            id: e.id,
            firstName: e.firstName,
            lastName: e.lastName,
            preferredName: e.preferredName,
            email: e.email,
            avatarUrl: e.avatarUrl,
            startDate: e.startDate,
            createdAt: e.createdAt,
            departmentName: e.department.name,
            workflowId: wfId,
            workflowName: wfId ? (wfNameById.get(wfId) ?? null) : null,
            completionPercent: pct,
            completedTasks: done,
            totalTasks: t,
            overdueCount: overdue,
          };
        }),
      };
    }),

  trackerDetail: managerProcedure
    .input(z.object({ employeeId: z.string().uuid() }))
    .query(async ({ input }) => buildTrackerDetailPayload(input.employeeId)),

  byEmployee: adminProcedure
    .input(z.object({ employeeId: z.string().uuid() }))
    .query(async ({ input }) => buildTrackerDetailPayload(input.employeeId)),

  assignWorkflow: adminProcedure
    .input(
      z.object({
        employeeId: z.string().uuid(),
        workflowId: z.string().uuid(),
      })
    )
    .mutation(async ({ ctx, input }) =>
      assignEmployeeOnboardingWorkflowCore({
        employeeId: input.employeeId,
        workflowId: input.workflowId,
        actorUserId: ctx.user.id,
      })
    ),

  adminOverride: adminProcedure
    .input(z.object({ employeeTaskId: z.string().uuid() }))
    .mutation(async ({ input }) => {
      const task = await prisma.employeeOnboardingTask.findUnique({
        where: { id: input.employeeTaskId },
      });
      if (!task) throw new TRPCError({ code: "NOT_FOUND" });
      await prisma.employeeOnboardingTask.update({
        where: { id: input.employeeTaskId },
        data: {
          status: EmployeeOnboardingTaskStatus.COMPLETE,
          completedAt: new Date(),
        },
      });
      await markOnboardingCompletionComplete(
        task.employeeId,
        task.workflowTaskId
      );
      return { ok: true as const };
    }),

  sendReminder: managerProcedure
    .input(z.object({ employeeId: z.string().uuid() }))
    .mutation(async ({ input }) => {
      const e = await prisma.employee.findUnique({
        where: { id: input.employeeId },
        select: {
          userId: true,
          firstName: true,
          email: true,
        },
      });
      if (!e?.userId) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Employee has no portal login",
        });
      }
      const base = appBaseUrl();
      await createNotification({
        userId: e.userId,
        type: "ONBOARDING",
        title: "Onboarding reminder",
        message: "Please complete your remaining onboarding tasks.",
        linkUrl: "/onboarding",
      });
      await sendTriggerEmail({
        trigger: "onboarding_task_overdue",
        to: e.email,
        subject: "Reminder: complete your onboarding",
        props: {
          taskName: "your onboarding checklist",
          portalUrl: `${base}/onboarding`,
        },
      });
      return { ok: true as const };
    }),

  sendTaskReminder: managerProcedure
    .input(z.object({ employeeTaskId: z.string().uuid() }))
    .mutation(async ({ input }) => {
      const t = await prisma.employeeOnboardingTask.findUnique({
        where: { id: input.employeeTaskId },
        include: {
          employee: {
            select: {
              userId: true,
              email: true,
              firstName: true,
              startDate: true,
            },
          },
        },
      });
      if (!t) throw new TRPCError({ code: "NOT_FOUND" });
      if (t.status === "COMPLETE") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Task already complete",
        });
      }
      const base = appBaseUrl();
      if (t.employee.userId) {
        await createNotification({
          userId: t.employee.userId,
          type: "ONBOARDING",
          title: "Task reminder",
          message: `Please complete: ${t.taskName}`,
          linkUrl: "/onboarding",
        });
      }
      await sendTriggerEmail({
        trigger: "onboarding_task_overdue",
        to: t.employee.email,
        props: {
          taskName: t.taskName,
          portalUrl: `${base}/onboarding`,
        },
      });
      return { ok: true as const };
    }),

  me: employeeProcedure.query(async ({ ctx }) =>
    buildMyOnboardingData(ctx.user.id)
  ),

  completeTask: employeeProcedure
    .input(
      z.discriminatedUnion("kind", [
        z.object({
          kind: z.literal("manual"),
          employeeTaskId: z.string().uuid(),
        }),
        z.object({
          kind: z.literal("form"),
          employeeTaskId: z.string().uuid(),
          payload: z.record(z.string(), z.string()),
        }),
        z.object({
          kind: z.literal("upload"),
          employeeTaskId: z.string().uuid(),
          fileUrl: z.string().min(1),
        }),
        z.object({
          kind: z.literal("doc_sign"),
          employeeTaskId: z.string().uuid(),
        }),
      ])
    )
    .mutation(async ({ ctx, input }) => {
      const emp = await getEmployeeForUser(ctx.user.id);
      if (!emp) throw new TRPCError({ code: "NOT_FOUND" });
      const task = await prisma.employeeOnboardingTask.findFirst({
        where: { id: input.employeeTaskId, employeeId: emp.id },
      });
      if (!task) throw new TRPCError({ code: "NOT_FOUND" });

      if (input.kind === "manual") {
        if (task.taskType !== OnboardingTaskType.MANUAL) {
          throw new TRPCError({ code: "BAD_REQUEST" });
        }
      } else if (input.kind === "form") {
        if (task.taskType !== OnboardingTaskType.FORM_FILL) {
          throw new TRPCError({ code: "BAD_REQUEST" });
        }
      } else if (input.kind === "upload") {
        if (task.taskType !== OnboardingTaskType.FILE_UPLOAD) {
          throw new TRPCError({ code: "BAD_REQUEST" });
        }
      } else if (input.kind === "doc_sign") {
        if (task.taskType !== OnboardingTaskType.DOC_SIGN) {
          throw new TRPCError({ code: "BAD_REQUEST" });
        }
      }

      const data: Prisma.EmployeeOnboardingTaskUpdateInput = {
        status: EmployeeOnboardingTaskStatus.COMPLETE,
        completedAt: new Date(),
      };
      if (input.kind === "form") {
        data.resultData = JSON.stringify(input.payload);
      }
      if (input.kind === "upload") {
        data.resultData = JSON.stringify({ fileUrl: input.fileUrl });
      }

      await prisma.employeeOnboardingTask.update({
        where: { id: task.id },
        data,
      });
      await markOnboardingCompletionComplete(
        task.employeeId,
        task.workflowTaskId
      );
      return { ok: true as const };
    }),
});

export const onboardingRouter = createTRPCRouter({
  /** Profile tab: assigned workflow + task rows (empty when none). */
  getEmployeeOnboarding: managerProcedure
    .input(z.object({ employeeId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      await assertManagerOrAdminCanAccessEmployee(ctx.user, input.employeeId);
      const data = await getEmployeeOnboardingForProfile(input.employeeId);
      if (!data) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Employee not found" });
      }
      return data;
    }),

  /** Active workflows for assign / change workflow dropdowns. */
  getWorkflows: managerProcedure.query(() =>
    prisma.onboardingWorkflow.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        _count: { select: { tasks: true } },
      },
    })
  ),

  /** Assign or replace onboarding workflow for an employee (materializes tasks). */
  assignWorkflow: managerProcedure
    .input(
      z.object({
        employeeId: z.string().uuid(),
        workflowId: z.string().uuid(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await assertManagerOrAdminCanAccessEmployee(ctx.user, input.employeeId);
      return assignEmployeeOnboardingWorkflowCore({
        employeeId: input.employeeId,
        workflowId: input.workflowId,
        actorUserId: ctx.user.id,
      });
    }),

  /** Mark an employee onboarding task complete (manager/admin on behalf of employee). */
  completeTask: managerProcedure
    .input(z.object({ taskId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const task = await prisma.employeeOnboardingTask.findUnique({
        where: { id: input.taskId },
        select: {
          id: true,
          employeeId: true,
          status: true,
          workflowTaskId: true,
        },
      });
      if (!task) throw new TRPCError({ code: "NOT_FOUND" });
      await assertManagerOrAdminCanAccessEmployee(ctx.user, task.employeeId);
      if (task.status === EmployeeOnboardingTaskStatus.COMPLETE) {
        return { ok: true as const };
      }
      await prisma.employeeOnboardingTask.update({
        where: { id: task.id },
        data: {
          status: EmployeeOnboardingTaskStatus.COMPLETE,
          completedAt: new Date(),
        },
      });
      await markOnboardingCompletionComplete(
        task.employeeId,
        task.workflowTaskId
      );
      return { ok: true as const };
    }),

  workflows: onboardingWorkflowsRouter,
  tasks: onboardingTasksRouter,
  employeeOnboarding: onboardingEmployeeRouter,
});
