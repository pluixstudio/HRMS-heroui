import { z } from "zod";
import { TRPCError } from "@trpc/server";
import {
  AppraisalCycleStatus,
  AppraisalScopeType,
  AuditAction,
  GoalStatus,
  GoalVisibility,
  PerformanceRecommendation,
  PerformanceReviewStatus,
  PerformanceReviewType,
  Prisma,
  ProbationDays,
} from "@prisma/client";
import { addDays, differenceInCalendarDays, isBefore, startOfDay } from "date-fns";
import {
  createTRPCRouter,
  adminProcedure,
  managerProcedure,
  protectedProcedure,
} from "@/server/trpc";
import { prisma } from "@/lib/prisma";
import { averageScore, COMPETENCY_KEYS } from "@/lib/performance-constants";

const scoresSchema = z.record(z.string(), z.number().min(1).max(5));

const commentsSchema = z.record(z.string(), z.string().max(2000)).optional();

function milestonesForProbation(
  probationDays: ProbationDays
): { type: PerformanceReviewType; offsetDays: number }[] {
  switch (probationDays) {
    case ProbationDays.ZERO:
      return [];
    case ProbationDays.THIRTY:
      return [{ type: PerformanceReviewType.PROBATION_30, offsetDays: 30 }];
    case ProbationDays.SIXTY:
      return [
        { type: PerformanceReviewType.PROBATION_30, offsetDays: 30 },
        { type: PerformanceReviewType.PROBATION_60, offsetDays: 60 },
      ];
    case ProbationDays.NINETY:
      return [
        { type: PerformanceReviewType.PROBATION_30, offsetDays: 30 },
        { type: PerformanceReviewType.PROBATION_60, offsetDays: 60 },
        { type: PerformanceReviewType.PROBATION_90, offsetDays: 90 },
      ];
    default:
      return [];
  }
}

function probationLengthLabel(days: ProbationDays): string {
  switch (days) {
    case ProbationDays.ZERO:
      return "None";
    case ProbationDays.THIRTY:
      return "30 days";
    case ProbationDays.SIXTY:
      return "60 days";
    case ProbationDays.NINETY:
      return "90 days";
    default:
      return "—";
  }
}

async function defaultReviewerUserId(
  employeeId: string,
  fallbackUserId: string
): Promise<string> {
  const emp = await prisma.employee.findUnique({
    where: { id: employeeId },
    include: { manager: { include: { user: true } } },
  });
  return emp?.manager?.user?.id ?? fallbackUserId;
}

async function requireEmployeeProfile(userId: string) {
  const emp = await prisma.employee.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!emp) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "No employee profile",
    });
  }
  return emp;
}

async function assertCanAccessEmployeeGoals(
  user: { id: string; role: string },
  employeeId: string
) {
  if (user.role === "admin") return;
  const me = await prisma.employee.findUnique({
    where: { userId: user.id },
    select: { id: true },
  });
  if (!me) {
    throw new TRPCError({ code: "FORBIDDEN" });
  }
  if (me.id === employeeId) return;
  if (user.role === "manager") {
    const target = await prisma.employee.findUnique({
      where: { id: employeeId },
      select: { managerId: true },
    });
    if (target?.managerId === me.id) return;
  }
  throw new TRPCError({ code: "FORBIDDEN" });
}

function progressToStatus(progress: number): GoalStatus {
  if (progress <= 0) return GoalStatus.NOT_STARTED;
  if (progress >= 100) return GoalStatus.COMPLETE;
  return GoalStatus.IN_PROGRESS;
}

function textFromHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function notifyHrProbationReviewSubmitted(
  reviewId: string,
  employeeName: string
) {
  const admins = await prisma.user.findMany({
    where: { role: "ADMIN", status: "ACTIVE" },
    select: { id: true },
  });
  for (const u of admins) {
    await prisma.notification.create({
      data: {
        userId: u.id,
        type: "PERFORMANCE",
        title: "Probation review submitted",
        body: `${employeeName}: manager submitted a probation review. Employee response may be pending.`,
        linkUrl: `/performance/probation/${reviewId}`,
      },
    });
  }
}

async function eligibleEmployeeCount(c: {
  scopeType: AppraisalScopeType;
  departmentIds: Prisma.JsonValue;
  targetEmployeeIds?: Prisma.JsonValue;
}): Promise<number> {
  const whereEmp: Prisma.EmployeeWhereInput = { status: "ACTIVE" };
  if (c.scopeType === AppraisalScopeType.DEPARTMENTS) {
    whereEmp.departmentId = { in: c.departmentIds as string[] };
  }
  if (c.scopeType === AppraisalScopeType.SPECIFIC_EMPLOYEES) {
    const ids = (c.targetEmployeeIds as string[]) ?? [];
    whereEmp.id = { in: ids };
  }
  return prisma.employee.count({ where: whereEmp });
}

async function launchAppraisalCycleInternal(cycleId: string, actorUserId: string) {
  const cycle = await prisma.appraisalCycle.findUnique({
    where: { id: cycleId },
  });
  if (!cycle || cycle.status !== AppraisalCycleStatus.DRAFT) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Cycle cannot be launched",
    });
  }

  const whereEmp: Prisma.EmployeeWhereInput = {
    status: "ACTIVE",
  };
  if (cycle.scopeType === AppraisalScopeType.DEPARTMENTS) {
    const ids = cycle.departmentIds as string[];
    whereEmp.departmentId = { in: ids };
  }
  if (cycle.scopeType === AppraisalScopeType.SPECIFIC_EMPLOYEES) {
    const ids = (cycle.targetEmployeeIds as string[]) ?? [];
    if (!ids.length) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Select at least one employee",
      });
    }
    whereEmp.id = { in: ids };
  }

  const employees = await prisma.employee.findMany({
    where: whereEmp,
    select: { id: true },
  });

  const launchedAt = new Date();

  for (const e of employees) {
    const reviewerId = await defaultReviewerUserId(e.id, actorUserId);
    const emptyScores = Object.fromEntries(
      COMPETENCY_KEYS.map((k) => [k, 3])
    ) as Record<string, number>;

    await prisma.performanceReview.upsert({
      where: {
        appraisalCycleId_employeeId: {
          appraisalCycleId: cycle.id,
          employeeId: e.id,
        },
      },
      create: {
        employeeId: e.id,
        reviewerId,
        type: PerformanceReviewType.APPRAISAL,
        periodStart: cycle.periodStart,
        periodEnd: cycle.periodEnd,
        scores: emptyScores,
        competencyComments: {},
        overallScore: averageScore(emptyScores),
        status: PerformanceReviewStatus.SCHEDULED,
        appraisalCycleId: cycle.id,
      },
      update: {},
    });
  }

  await prisma.appraisalCycle.update({
    where: { id: cycleId },
    data: {
      status: AppraisalCycleStatus.ACTIVE,
      launchedAt,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: actorUserId,
      action: AuditAction.SEND,
      entityType: "AppraisalCycle",
      entityId: cycleId,
      metadata: { participants: employees.length },
    },
  });

  return { participants: employees.length };
}

export const performanceRouter = createTRPCRouter({
  /** Spec: probationReviews.list */
  listProbationMilestones: adminProcedure
    .input(
      z
        .object({
          departmentId: z.string().uuid().optional(),
          search: z.string().optional(),
        })
        .optional()
    )
    .query(async ({ input }) => {
    const employees = await prisma.employee.findMany({
      where: {
        probationDays: { not: ProbationDays.ZERO },
        status: "ACTIVE",
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        avatarUrl: true,
        startDate: true,
        probationDays: true,
        department: { select: { id: true, name: true } },
      },
    });

    const reviews = await prisma.performanceReview.findMany({
      where: {
        type: {
          in: [
            PerformanceReviewType.PROBATION_30,
            PerformanceReviewType.PROBATION_60,
            PerformanceReviewType.PROBATION_90,
          ],
        },
      },
      select: {
        id: true,
        employeeId: true,
        type: true,
        status: true,
        periodEnd: true,
        managerSubmittedAt: true,
        employeeSubmittedAt: true,
      },
    });

    const reviewKey = (empId: string, t: PerformanceReviewType) =>
      reviews.find((r) => r.employeeId === empId && r.type === t);

    const rows: {
      key: string;
      reviewId: string | null;
      employeeId: string;
      employeeName: string;
      avatarUrl: string | null;
      departmentId: string;
      departmentName: string;
      startDate: Date;
      probationLength: string;
      reviewType: PerformanceReviewType;
      dueDate: Date;
      daysRemaining: number | null;
      status: PerformanceReviewStatus;
      completed: boolean;
      urgency: "overdue" | "due_soon" | "ok" | "complete";
      managerSubmittedAt: Date | null;
    }[] = [];

    const today = startOfDay(new Date());

    for (const e of employees) {
      const ms = milestonesForProbation(e.probationDays);
      for (const m of ms) {
        const dueDate = startOfDay(addDays(e.startDate, m.offsetDays));
        const existing = reviewKey(e.id, m.type);
        const completed =
          existing?.status === PerformanceReviewStatus.COMPLETE;
        const status = existing?.status ?? PerformanceReviewStatus.SCHEDULED;

        let urgency: "overdue" | "due_soon" | "ok" | "complete" = "ok";
        if (completed) urgency = "complete";
        else if (isBefore(dueDate, today)) urgency = "overdue";
        else {
          const daysUntil = Math.ceil(
            (dueDate.getTime() - today.getTime()) / 86400000
          );
          if (daysUntil <= 7) urgency = "due_soon";
        }

        const daysRemaining = completed
          ? null
          : differenceInCalendarDays(dueDate, today);

        rows.push({
          key: `${e.id}-${m.type}`,
          reviewId: existing?.id ?? null,
          employeeId: e.id,
          employeeName: `${e.firstName} ${e.lastName}`,
          avatarUrl: e.avatarUrl,
          departmentId: e.department.id,
          departmentName: e.department.name,
          startDate: e.startDate,
          probationLength: probationLengthLabel(e.probationDays),
          reviewType: m.type,
          dueDate,
          daysRemaining,
          status,
          completed,
          urgency,
          managerSubmittedAt: existing?.managerSubmittedAt ?? null,
        });
      }
    }

    let out = rows;
    if (input?.departmentId) {
      out = out.filter((r) => r.departmentId === input.departmentId);
    }
    if (input?.search?.trim()) {
      const q = input.search.trim().toLowerCase();
      out = out.filter((r) => r.employeeName.toLowerCase().includes(q));
    }

    out.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
    return out;
  }),

  /** Auto-create DB rows for all probation milestones (spec: probationReviews.create batch). */
  syncAllProbationReviews: adminProcedure.mutation(async ({ ctx }) => {
    const employees = await prisma.employee.findMany({
      where: {
        probationDays: { not: ProbationDays.ZERO },
        status: "ACTIVE",
      },
    });
    let created = 0;
    for (const emp of employees) {
      const ms = milestonesForProbation(emp.probationDays);
      for (const m of ms) {
        const exists = await prisma.performanceReview.findFirst({
          where: { employeeId: emp.id, type: m.type },
        });
        if (exists) continue;

        const dueDate = startOfDay(addDays(emp.startDate, m.offsetDays));
        const reviewerId = await defaultReviewerUserId(emp.id, ctx.user.id);
        const emptyScores = Object.fromEntries(
          COMPETENCY_KEYS.map((k) => [k, 3])
        ) as Record<string, number>;

        await prisma.performanceReview.create({
          data: {
            employeeId: emp.id,
            reviewerId,
            type: m.type,
            periodStart: startOfDay(emp.startDate),
            periodEnd: dueDate,
            scores: emptyScores,
            competencyComments: {},
            overallScore: averageScore(emptyScores),
            status: PerformanceReviewStatus.SCHEDULED,
          },
        });
        created += 1;
      }
    }
    await prisma.auditLog.create({
      data: {
        userId: ctx.user.id,
        action: AuditAction.OTHER,
        entityType: "PerformanceReview",
        entityId: "bulk-sync",
        metadata: { created },
      },
    });
    return { created };
  }),

  ensureProbationReview: adminProcedure
    .input(
      z.object({
        employeeId: z.string().uuid(),
        reviewType: z.nativeEnum(PerformanceReviewType),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (
        input.reviewType !== PerformanceReviewType.PROBATION_30 &&
        input.reviewType !== PerformanceReviewType.PROBATION_60 &&
        input.reviewType !== PerformanceReviewType.PROBATION_90
      ) {
        throw new TRPCError({ code: "BAD_REQUEST" });
      }

      const existing = await prisma.performanceReview.findFirst({
        where: { employeeId: input.employeeId, type: input.reviewType },
      });
      if (existing) return existing;

      const emp = await prisma.employee.findUnique({
        where: { id: input.employeeId },
      });
      if (!emp || emp.probationDays === ProbationDays.ZERO) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Employee not on probation",
        });
      }

      const ms = milestonesForProbation(emp.probationDays);
      const m = ms.find((x) => x.type === input.reviewType);
      if (!m) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Review type does not apply to this probation length",
        });
      }

      const dueDate = startOfDay(addDays(emp.startDate, m.offsetDays));
      const reviewerId = await defaultReviewerUserId(
        input.employeeId,
        ctx.user.id
      );

      const emptyScores = Object.fromEntries(
        COMPETENCY_KEYS.map((k) => [k, 3])
      ) as Record<string, number>;

      const row = await prisma.performanceReview.create({
        data: {
          employeeId: input.employeeId,
          reviewerId,
          type: input.reviewType,
          periodStart: startOfDay(emp.startDate),
          periodEnd: dueDate,
          scores: emptyScores,
          competencyComments: {},
          overallScore: averageScore(emptyScores),
          status: PerformanceReviewStatus.SCHEDULED,
        },
      });

      await prisma.auditLog.create({
        data: {
          userId: ctx.user.id,
          action: AuditAction.CREATE,
          entityType: "PerformanceReview",
          entityId: row.id,
          metadata: { type: row.type },
        },
      });

      return row;
    }),

  /** Manager: ensure a probation milestone exists for a direct report (same rules as admin). */
  ensureProbationReviewForDirectReport: managerProcedure
    .input(
      z.object({
        employeeId: z.string().uuid(),
        reviewType: z.nativeEnum(PerformanceReviewType),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (
        input.reviewType !== PerformanceReviewType.PROBATION_30 &&
        input.reviewType !== PerformanceReviewType.PROBATION_60 &&
        input.reviewType !== PerformanceReviewType.PROBATION_90
      ) {
        throw new TRPCError({ code: "BAD_REQUEST" });
      }

      const me = await prisma.employee.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (!me) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "No employee profile",
        });
      }

      const report = await prisma.employee.findUnique({
        where: { id: input.employeeId },
        select: { id: true, managerId: true, probationDays: true, startDate: true },
      });
      if (!report || report.managerId !== me.id) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You can only request reviews for your direct reports.",
        });
      }

      const existing = await prisma.performanceReview.findFirst({
        where: { employeeId: input.employeeId, type: input.reviewType },
      });
      if (existing) return existing;

      if (report.probationDays === ProbationDays.ZERO) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Employee not on probation",
        });
      }

      const ms = milestonesForProbation(report.probationDays);
      const m = ms.find((x) => x.type === input.reviewType);
      if (!m) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Review type does not apply to this probation length",
        });
      }

      const dueDate = startOfDay(addDays(report.startDate, m.offsetDays));
      const reviewerId = await defaultReviewerUserId(
        input.employeeId,
        ctx.user.id
      );

      const emptyScores = Object.fromEntries(
        COMPETENCY_KEYS.map((k) => [k, 3])
      ) as Record<string, number>;

      const row = await prisma.performanceReview.create({
        data: {
          employeeId: input.employeeId,
          reviewerId,
          type: input.reviewType,
          periodStart: startOfDay(report.startDate),
          periodEnd: dueDate,
          scores: emptyScores,
          competencyComments: {},
          overallScore: averageScore(emptyScores),
          status: PerformanceReviewStatus.SCHEDULED,
        },
      });

      await prisma.auditLog.create({
        data: {
          userId: ctx.user.id,
          action: AuditAction.CREATE,
          entityType: "PerformanceReview",
          entityId: row.id,
          metadata: { type: row.type, scope: "manager" },
        },
      });

      return row;
    }),

  /** Admin: close probation review after manager submit (e.g. employee response waived). */
  markProbationReviewComplete: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const r = await prisma.performanceReview.findUnique({
        where: { id: input.id },
      });
      if (!r) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      if (r.type === PerformanceReviewType.APPRAISAL) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Only probation reviews can be marked complete here",
        });
      }
      if (r.status === PerformanceReviewStatus.COMPLETE) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Review is already complete",
        });
      }
      if (!r.managerSubmittedAt) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Manager must submit before marking complete",
        });
      }

      await prisma.performanceReview.update({
        where: { id: input.id },
        data: {
          status: PerformanceReviewStatus.COMPLETE,
          completedAt: new Date(),
        },
      });

      await prisma.auditLog.create({
        data: {
          userId: ctx.user.id,
          action: AuditAction.APPROVE,
          entityType: "PerformanceReview",
          entityId: input.id,
          metadata: { markComplete: true },
        },
      });

      return { ok: true as const };
    }),

  getReviewById: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ input }) => {
      const r = await prisma.performanceReview.findUnique({
        where: { id: input.id },
        include: {
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              userId: true,
              avatarUrl: true,
              jobTitle: true,
              startDate: true,
              department: { select: { id: true, name: true } },
            },
          },
          reviewer: {
            select: {
              id: true,
              email: true,
              employee: {
                select: { firstName: true, lastName: true },
              },
            },
          },
          appraisalCycle: {
            select: {
              id: true,
              name: true,
              status: true,
              selfAssessmentEnabled: true,
            },
          },
        },
      });
      if (!r) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      return r;
    }),

  submitManagerReview: adminProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        scores: scoresSchema,
        competencyComments: commentsSchema,
        recommendation: z.nativeEnum(PerformanceRecommendation).optional(),
        managerComments: z.string().max(50000),
        submit: z.boolean(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const r = await prisma.performanceReview.findUnique({
        where: { id: input.id },
        include: { appraisalCycle: true },
      });
      if (!r) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      if (r.appraisalCycle?.status === AppraisalCycleStatus.CLOSED) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "This appraisal cycle is closed.",
        });
      }
      if (r.managerSubmittedAt) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Manager section is locked",
        });
      }

      if (input.submit) {
        if (textFromHtml(input.managerComments).length < 3) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Manager comments are required before submission",
          });
        }
        if (!input.recommendation) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Recommendation is required to submit",
          });
        }
        for (const k of COMPETENCY_KEYS) {
          if (input.scores[k] == null || input.scores[k] < 1 || input.scores[k] > 5) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: `Rating required for ${k}`,
            });
          }
        }

        if (r.type === PerformanceReviewType.APPRAISAL) {
          const selfOn = r.appraisalCycle?.selfAssessmentEnabled ?? false;
          if (
            selfOn &&
            (r.status !== PerformanceReviewStatus.AWAITING_MANAGER ||
              !r.employeeSubmittedAt)
          ) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message:
                "Employee self-assessment must be submitted before manager review for this cycle",
            });
          }
        }
      }

      const overall = averageScore(input.scores as Record<string, number>);
      const comments = input.competencyComments ?? {};

      let nextStatus = r.status;
      let managerSubmittedAt: Date | null = r.managerSubmittedAt;
      let completedAt: Date | null = r.completedAt;

      if (!input.submit && r.status === PerformanceReviewStatus.SCHEDULED) {
        nextStatus = PerformanceReviewStatus.IN_PROGRESS;
      }

      if (input.submit) {
        managerSubmittedAt = new Date();
        if (r.type === PerformanceReviewType.APPRAISAL) {
          const selfOn = r.appraisalCycle?.selfAssessmentEnabled ?? false;
          if (!selfOn) {
            nextStatus = PerformanceReviewStatus.COMPLETE;
            completedAt = new Date();
          } else {
            nextStatus = PerformanceReviewStatus.COMPLETE;
            completedAt = new Date();
          }
        } else {
          nextStatus = PerformanceReviewStatus.AWAITING_EMPLOYEE;
        }
      }

      const updated = await prisma.performanceReview.update({
        where: { id: input.id },
        data: {
          scores: input.scores as Prisma.InputJsonValue,
          competencyComments: comments as Prisma.InputJsonValue,
          overallScore: overall,
          ...(input.recommendation !== undefined
            ? { recommendation: input.recommendation }
            : {}),
          managerComments: input.managerComments,
          status: nextStatus,
          managerSubmittedAt,
          completedAt,
        },
      });

      await prisma.auditLog.create({
        data: {
          userId: ctx.user.id,
          action: input.submit ? AuditAction.APPROVE : AuditAction.UPDATE,
          entityType: "PerformanceReview",
          entityId: input.id,
          metadata: { submit: input.submit },
        },
      });

      if (
        input.submit &&
        r.type !== PerformanceReviewType.APPRAISAL
      ) {
        const emp = await prisma.employee.findUnique({
          where: { id: r.employeeId },
          select: { firstName: true, lastName: true },
        });
        await notifyHrProbationReviewSubmitted(
          input.id,
          emp ? `${emp.firstName} ${emp.lastName}` : "Employee"
        );
      }

      return updated;
    }),

  /** Employee self-service: submit self-assessment (appraisal) or response after manager (probation). */
  submitEmployeeReview: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        employeeScores: scoresSchema,
        employeeCompetencyComments: commentsSchema,
        employeeResponse: z.string().max(50000),
        submit: z.boolean(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const me = await requireEmployeeProfile(ctx.user.id);

      const r = await prisma.performanceReview.findUnique({
        where: { id: input.id },
        include: { appraisalCycle: true },
      });
      if (!r || r.employeeId !== me.id) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      if (r.appraisalCycle?.status === AppraisalCycleStatus.CLOSED) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "This appraisal cycle is closed.",
        });
      }
      if (r.employeeSubmittedAt) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Already submitted",
        });
      }

      const isProbation =
        r.type !== PerformanceReviewType.APPRAISAL;
      const isAppraisal = r.type === PerformanceReviewType.APPRAISAL;

      if (isProbation && !r.managerSubmittedAt) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Manager must submit before you can respond",
        });
      }

      if (isAppraisal && r.appraisalCycle) {
        if (r.appraisalCycle.status !== AppraisalCycleStatus.ACTIVE) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "This appraisal cycle is not open yet",
          });
        }
        if (!r.appraisalCycle.selfAssessmentEnabled) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Self-assessment is disabled for this cycle",
          });
        }
      }

      if (input.submit) {
        for (const k of COMPETENCY_KEYS) {
          const v = input.employeeScores[k];
          if (v == null || v < 1 || v > 5) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: `Self rating required for ${k}`,
            });
          }
        }
      } else {
        for (const k of COMPETENCY_KEYS) {
          const v = input.employeeScores[k];
          if (v != null && (v < 1 || v > 5)) {
            throw new TRPCError({ code: "BAD_REQUEST" });
          }
        }
      }

      const partialScores = COMPETENCY_KEYS.reduce(
        (acc, k) => {
          const v = input.employeeScores[k];
          if (v != null) acc[k] = v;
          return acc;
        },
        {} as Record<string, number>
      );
      const empComments = input.employeeCompetencyComments ?? {};

      let nextStatus = r.status;
      let employeeSubmittedAt: Date | null = r.employeeSubmittedAt;
      let completedAt: Date | null = r.completedAt;

      if (input.submit) {
        employeeSubmittedAt = new Date();
        if (isProbation) {
          nextStatus = PerformanceReviewStatus.COMPLETE;
          completedAt = new Date();
        } else {
          nextStatus = PerformanceReviewStatus.AWAITING_MANAGER;
        }
      }

      const empOverallSubmit = input.submit
        ? averageScore(input.employeeScores as Record<string, number>)
        : undefined;
      const empOverallDraft =
        !input.submit && Object.keys(partialScores).length > 0
          ? averageScore(partialScores)
          : undefined;

      const updated = await prisma.performanceReview.update({
        where: { id: input.id },
        data: {
          employeeScores: input.employeeScores as Prisma.InputJsonValue,
          employeeCompetencyComments: empComments as Prisma.InputJsonValue,
          ...(empOverallSubmit !== undefined
            ? { employeeOverallScore: empOverallSubmit }
            : empOverallDraft !== undefined
              ? { employeeOverallScore: empOverallDraft }
              : {}),
          employeeResponse: input.employeeResponse,
          employeeSubmittedAt,
          status: nextStatus,
          completedAt,
        },
      });

      await prisma.auditLog.create({
        data: {
          userId: ctx.user.id,
          action: AuditAction.UPDATE,
          entityType: "PerformanceReview",
          entityId: input.id,
          metadata: { employeeSubmit: input.submit },
        },
      });

      return updated;
    }),

  listAppraisalCycles: adminProcedure.query(async () => {
    const cycles = await prisma.appraisalCycle.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { reviews: true } },
      },
    });
    return Promise.all(
      cycles.map(async (c) => {
        const participantCount =
          c.status === AppraisalCycleStatus.DRAFT
            ? await eligibleEmployeeCount({
                scopeType: c.scopeType,
                departmentIds: c.departmentIds,
                targetEmployeeIds: c.targetEmployeeIds,
              })
            : c._count.reviews;

        let completionPct = 0;
        let submittedCount = 0;
        if (c.status !== AppraisalCycleStatus.DRAFT) {
          const revs = await prisma.performanceReview.findMany({
            where: { appraisalCycleId: c.id },
            select: { status: true, managerSubmittedAt: true },
          });
          const total = revs.length || 1;
          submittedCount = revs.filter(
            (x) =>
              x.status === PerformanceReviewStatus.COMPLETE ||
              x.managerSubmittedAt != null
          ).length;
          const complete = revs.filter(
            (x) => x.status === PerformanceReviewStatus.COMPLETE
          ).length;
          completionPct = Math.round((complete / total) * 100);
        }

        return {
          id: c.id,
          name: c.name,
          periodStart: c.periodStart,
          periodEnd: c.periodEnd,
          scopeType: c.scopeType,
          departmentIds: c.departmentIds as string[],
          targetEmployeeIds: (c.targetEmployeeIds as string[]) ?? [],
          selfAssessmentEnabled: c.selfAssessmentEnabled,
          managerReviewEnabled: c.managerReviewEnabled,
          status: c.status,
          launchedAt: c.launchedAt,
          participantCount,
          completionPct,
          submittedCount,
        };
      })
    );
  }),

  createAppraisalCycle: adminProcedure
    .input(
      z.object({
        name: z.string().min(1),
        periodStart: z.coerce.date(),
        periodEnd: z.coerce.date(),
        scopeType: z.nativeEnum(AppraisalScopeType),
        departmentIds: z.array(z.string().uuid()).default([]),
        targetEmployeeIds: z.array(z.string().uuid()).default([]),
        selfAssessmentEnabled: z.boolean().default(true),
        managerReviewEnabled: z.boolean().default(true),
        launchImmediately: z.boolean().default(false),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (input.scopeType === AppraisalScopeType.DEPARTMENTS) {
        if (!input.departmentIds.length) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Select at least one department",
          });
        }
      }
      if (input.scopeType === AppraisalScopeType.SPECIFIC_EMPLOYEES) {
        if (!input.targetEmployeeIds.length) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Select at least one employee",
          });
        }
      }
      const row = await prisma.appraisalCycle.create({
        data: {
          name: input.name,
          periodStart: startOfDay(input.periodStart),
          periodEnd: startOfDay(input.periodEnd),
          scopeType: input.scopeType,
          departmentIds: input.departmentIds,
          targetEmployeeIds: input.targetEmployeeIds,
          selfAssessmentEnabled: input.selfAssessmentEnabled,
          managerReviewEnabled: input.managerReviewEnabled,
          status: AppraisalCycleStatus.DRAFT,
        },
      });
      await prisma.auditLog.create({
        data: {
          userId: ctx.user.id,
          action: AuditAction.CREATE,
          entityType: "AppraisalCycle",
          entityId: row.id,
          metadata: {},
        },
      });
      if (input.launchImmediately) {
        await launchAppraisalCycleInternal(row.id, ctx.user.id);
      }
      return row;
    }),

  launchAppraisalCycle: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      return launchAppraisalCycleInternal(input.id, ctx.user.id);
    }),

  getAppraisalCycleById: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ input }) => {
      const c = await prisma.appraisalCycle.findUnique({
        where: { id: input.id },
        include: {
          reviews: {
            include: {
              employee: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  email: true,
                  department: { select: { id: true, name: true } },
                },
              },
              reviewer: {
                select: {
                  email: true,
                  employee: { select: { firstName: true, lastName: true } },
                },
              },
            },
            orderBy: { employee: { lastName: "asc" } },
          },
        },
      });
      if (!c) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      const total = c.reviews.length;
      const complete = c.reviews.filter(
        (r) => r.status === PerformanceReviewStatus.COMPLETE
      ).length;
      const pendingSelf = c.reviews.filter(
        (r) =>
          c.selfAssessmentEnabled &&
          !r.employeeSubmittedAt &&
          r.status !== PerformanceReviewStatus.COMPLETE
      ).length;
      const pendingMgr = c.reviews.filter(
        (r) => !r.managerSubmittedAt && r.status !== PerformanceReviewStatus.COMPLETE
      ).length;
      const scores = c.reviews
        .map((r) => Number(r.overallScore))
        .filter((n) => !Number.isNaN(n));
      const avgScore =
        scores.length > 0
          ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) /
            100
          : null;
      return {
        cycle: c,
        stats: {
          total,
          complete,
          pendingSelf,
          pendingMgr,
          avgScore,
        },
      };
    }),

  closeAppraisalCycle: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const c = await prisma.appraisalCycle.findUnique({
        where: { id: input.id },
      });
      if (!c || c.status !== AppraisalCycleStatus.ACTIVE) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Only an active cycle can be closed",
        });
      }
      await prisma.appraisalCycle.update({
        where: { id: input.id },
        data: { status: AppraisalCycleStatus.CLOSED },
      });
      await prisma.auditLog.create({
        data: {
          userId: ctx.user.id,
          action: AuditAction.UPDATE,
          entityType: "AppraisalCycle",
          entityId: input.id,
          metadata: { closed: true },
        },
      });
      return { ok: true as const };
    }),

  deleteAppraisalCycle: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const c = await prisma.appraisalCycle.findUnique({
        where: { id: input.id },
      });
      if (!c || c.status !== AppraisalCycleStatus.DRAFT) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Only draft cycles can be deleted",
        });
      }
      await prisma.performanceReview.deleteMany({
        where: { appraisalCycleId: input.id },
      });
      await prisma.appraisalCycle.delete({ where: { id: input.id } });
      await prisma.auditLog.create({
        data: {
          userId: ctx.user.id,
          action: AuditAction.DELETE,
          entityType: "AppraisalCycle",
          entityId: input.id,
          metadata: {},
        },
      });
      return { ok: true as const };
    }),

  remindAppraisalCycleIncomplete: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const c = await prisma.appraisalCycle.findUnique({
        where: { id: input.id },
        include: {
          reviews: {
            where: {
              status: { not: PerformanceReviewStatus.COMPLETE },
            },
            include: {
              employee: { select: { userId: true, firstName: true, lastName: true } },
            },
          },
        },
      });
      if (!c || c.status !== AppraisalCycleStatus.ACTIVE) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Reminders only for active cycles",
        });
      }
      let n = 0;
      for (const r of c.reviews) {
        const uid = r.employee.userId;
        await prisma.notification.create({
          data: {
            userId: uid,
            type: "PERFORMANCE",
            title: "Appraisal reminder",
            body: `Please complete your tasks for appraisal cycle "${c.name}".`,
            linkUrl: "/me/performance",
          },
        });
        n += 1;
      }
      await prisma.auditLog.create({
        data: {
          userId: ctx.user.id,
          action: AuditAction.SEND,
          entityType: "AppraisalCycle",
          entityId: input.id,
          metadata: { reminders: n },
        },
      });
      return { reminded: n };
    }),

  listPerformanceReviewsByEmployee: adminProcedure
    .input(z.object({ employeeId: z.string().uuid() }))
    .query(async ({ input }) => {
      return prisma.performanceReview.findMany({
        where: { employeeId: input.employeeId },
        orderBy: { periodEnd: "desc" },
        include: {
          reviewer: {
            select: {
              email: true,
              employee: { select: { firstName: true, lastName: true } },
            },
          },
          appraisalCycle: { select: { id: true, name: true, status: true } },
        },
      });
    }),

  canEditGoalsFor: protectedProcedure
    .input(z.object({ employeeId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      try {
        await assertCanAccessEmployeeGoals(ctx.user, input.employeeId);
      } catch {
        return { canEdit: false as const };
      }
      const me = await prisma.employee.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (ctx.user.role === "admin") return { canEdit: true as const };
      if (me?.id === input.employeeId) return { canEdit: true as const };
      if (ctx.user.role === "manager") {
        const t = await prisma.employee.findUnique({
          where: { id: input.employeeId },
          select: { managerId: true },
        });
        if (t?.managerId === me?.id) return { canEdit: true as const };
      }
      return { canEdit: false as const };
    }),

  listGoals: protectedProcedure
    .input(
      z.object({
        employeeId: z.string().uuid(),
        status: z.nativeEnum(GoalStatus).optional(),
        visibility: z.nativeEnum(GoalVisibility).optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      await assertCanAccessEmployeeGoals(ctx.user, input.employeeId);
      return prisma.goal.findMany({
        where: {
          employeeId: input.employeeId,
          ...(input.status ? { status: input.status } : {}),
          ...(input.visibility ? { visibility: input.visibility } : {}),
        },
        orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
        include: {
          author: {
            select: {
              email: true,
              employee: { select: { firstName: true, lastName: true } },
            },
          },
        },
      });
    }),

  getMyReviewById: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const me = await requireEmployeeProfile(ctx.user.id);
      const r = await prisma.performanceReview.findFirst({
        where: { id: input.id, employeeId: me.id },
        include: {
          reviewer: {
            select: {
              id: true,
              email: true,
              employee: { select: { firstName: true, lastName: true } },
            },
          },
          appraisalCycle: {
            select: {
              id: true,
              name: true,
              status: true,
              selfAssessmentEnabled: true,
            },
          },
        },
      });
      if (!r) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      return r;
    }),

  createGoal: protectedProcedure
    .input(
      z.object({
        employeeId: z.string().uuid(),
        title: z.string().min(1),
        description: z.string().max(10000).optional(),
        dueDate: z.coerce.date().optional(),
        visibility: z.nativeEnum(GoalVisibility),
        progress: z.number().int().min(0).max(100).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await assertCanAccessEmployeeGoals(ctx.user, input.employeeId);
      const me = await prisma.employee.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (ctx.user.role === "employee" && input.employeeId !== me?.id) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }

      const progress = input.progress ?? 0;
      const status = progressToStatus(progress);

      const row = await prisma.goal.create({
        data: {
          employeeId: input.employeeId,
          title: input.title,
          description: input.description ?? null,
          dueDate: input.dueDate ? startOfDay(input.dueDate) : null,
          progress,
          status,
          visibility: input.visibility,
          createdBy: ctx.user.id,
        },
      });

      await prisma.auditLog.create({
        data: {
          userId: ctx.user.id,
          action: AuditAction.CREATE,
          entityType: "Goal",
          entityId: row.id,
          metadata: {},
        },
      });

      return row;
    }),

  updateGoal: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        title: z.string().min(1).optional(),
        description: z.string().max(10000).optional().nullable(),
        dueDate: z.coerce.date().optional().nullable(),
        visibility: z.nativeEnum(GoalVisibility).optional(),
        progress: z.number().int().min(0).max(100).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const g = await prisma.goal.findUnique({ where: { id: input.id } });
      if (!g) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      await assertCanAccessEmployeeGoals(ctx.user, g.employeeId);
      const me = await prisma.employee.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (ctx.user.role === "employee" && g.employeeId !== me?.id) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }

      const progress =
        input.progress !== undefined ? input.progress : g.progress;
      const status = progressToStatus(progress);

      const updated = await prisma.goal.update({
        where: { id: input.id },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.description !== undefined
            ? { description: input.description }
            : {}),
          ...(input.dueDate !== undefined
            ? {
                dueDate:
                  input.dueDate === null ? null : startOfDay(input.dueDate),
              }
            : {}),
          ...(input.visibility !== undefined
            ? { visibility: input.visibility }
            : {}),
          ...(input.progress !== undefined
            ? { progress: input.progress, status }
            : {}),
        },
      });

      return updated;
    }),

  deleteGoal: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const g = await prisma.goal.findUnique({ where: { id: input.id } });
      if (!g) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      await assertCanAccessEmployeeGoals(ctx.user, g.employeeId);
      const me = await prisma.employee.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (ctx.user.role === "employee" && g.employeeId !== me?.id) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      await prisma.goal.delete({ where: { id: input.id } });
      await prisma.auditLog.create({
        data: {
          userId: ctx.user.id,
          action: AuditAction.DELETE,
          entityType: "Goal",
          entityId: input.id,
          metadata: {},
        },
      });
      return { ok: true as const };
    }),

  myPerformance: protectedProcedure.query(async ({ ctx }) => {
    const me = await requireEmployeeProfile(ctx.user.id);

    const reviews = await prisma.performanceReview.findMany({
      where: { employeeId: me.id },
      orderBy: { periodEnd: "asc" },
      include: {
        reviewer: {
          select: {
            email: true,
            employee: { select: { firstName: true, lastName: true } },
          },
        },
        appraisalCycle: {
          select: { id: true, name: true, status: true, selfAssessmentEnabled: true },
        },
      },
    });

    const goals = await prisma.goal.findMany({
      where: { employeeId: me.id },
      orderBy: { createdAt: "desc" },
      include: {
        author: {
          select: { email: true },
        },
      },
    });

    return { employeeId: me.id, reviews, goals };
  }),
});
